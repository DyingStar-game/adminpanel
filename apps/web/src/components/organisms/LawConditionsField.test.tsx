import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createLawCatalogue, lawIds, simulationIds } from '@dyingstar-admin/testing';
import { emptyLaw, lawFormSchema, newCondition, type LawForm } from '@/lib/laws';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { LawConditionsField } from './LawConditionsField';

const catalogue = createLawCatalogue();

interface HarnessProps {
  values: Partial<LawForm>;
  /** The conditions, when "Check" is pressed. */
  onCheck?: (conditions: LawForm['conditions']) => void;
}
function Harness({ values, onCheck }: HarnessProps) {
  const form = useForm<LawForm>({
    resolver: zodResolver(lawFormSchema(catalogue)),
    defaultValues: { ...emptyLaw(), ...values },
  });
  return (
    <>
      <LawConditionsField form={form} catalogue={catalogue} />
      <button
        onClick={() => {
          void form.trigger();
          onCheck?.(form.getValues('conditions'));
        }}
      >
        Check
      </button>
    </>
  );
}

it('shows the fields a comparison needs, and removes a condition', async () => {
  useInProcessBff();
  renderWithProviders(
    <Harness
      values={{
        conditions: [{ ...newCondition('hour', 'number'), op: 'between', from: 20, to: 6 }],
      }}
    />,
  );
  expect(await screen.findByLabelText('From (h)')).toHaveValue(20);
  expect(screen.getByLabelText('To (excluded) (h)')).toHaveValue(6);
  await userEvent.click(screen.getByRole('combobox', { name: 'Comparison' }));
  await userEvent.click(await screen.findByRole('option', { name: 'at least' }));
  expect(screen.getByLabelText('Value (h)')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Remove condition 1' }));
  expect(screen.queryByRole('group', { name: 'Condition 1' })).toBeNull();
});

it('puts conditions together in groups, and shows an error where it is', async () => {
  useInProcessBff();
  const onCheck = vi.fn();
  renderWithProviders(<Harness values={{}} onCheck={onCheck} />);
  await userEvent.click(screen.getByRole('button', { name: 'Add a group' }));
  const group = screen.getByRole('group', { name: 'Group 1' });
  await userEvent.click(within(group).getByRole('combobox', { name: 'What the group asks' }));
  await userEvent.click(
    await screen.findByRole('option', { name: 'Except when one of these is met' }),
  );
  await userEvent.click(within(group).getByRole('button', { name: 'Add a condition' }));
  await userEvent.click(
    within(within(group).getByRole('group', { name: 'Condition 1.1' })).getByRole('button', {
      name: 'Cargo depot of every village',
    }),
  );
  await userEvent.click(screen.getByRole('button', { name: 'Check' }));
  const second = within(group).getByRole('group', { name: 'Condition 1.2' });
  expect(await within(second).findByText('Needed')).toBeInTheDocument();
  await userEvent.click(within(second).getByRole('button', { name: 'Remove condition 1.2' }));
  await userEvent.click(screen.getByRole('button', { name: 'Check' }));
  expect(onCheck.mock.lastCall?.[0]).toMatchObject([
    { op: 'none', of: [{ attribute: 'zone', op: 'one_of', values: ['depot'] }] },
  ]);
  await userEvent.click(within(group).getByRole('button', { name: 'Remove condition 1.1' }));
  await userEvent.click(screen.getByRole('button', { name: 'Check' }));
  expect(await screen.findByText('A group needs at least one condition')).toBeInTheDocument();
});

it('compares a measure with another one', async () => {
  useInProcessBff();
  const onCheck = vi.fn();
  const values = { act: 'damage' as const, conditions: [newCondition('cost', 'number')] };
  renderWithProviders(<Harness values={values} onCheck={onCheck} />);
  await userEvent.click(await screen.findByRole('combobox', { name: 'Compared with' }));
  await userEvent.click(await screen.findByRole('option', { name: 'Their account' }));
  const times = screen.getByLabelText('Multiplied by');
  await userEvent.clear(times);
  await userEvent.type(times, '0.1');
  await userEvent.click(screen.getByRole('button', { name: 'Check' }));
  expect(onCheck.mock.lastCall?.[0]).toMatchObject([
    { attribute: 'cost', than: 'balance', times: 0.1, value: 0 },
  ]);
});

it('names zones of the map, and one drawn on the spot', async () => {
  useInProcessBff();
  const onCheck = vi.fn();
  renderWithProviders(
    <Harness
      values={{ authorityId: simulationIds.ares, conditions: [newCondition('zone', 'text')] }}
      onCheck={onCheck}
    />,
  );
  await userEvent.click(await screen.findByRole('button', { name: 'Market square (M0002)' }));
  await userEvent.click(screen.getByRole('button', { name: 'Draw a zone' }));
  const dialog = await screen.findByRole('dialog', { name: 'Draw a zone' });
  await userEvent.type(within(dialog).getByLabelText('Name of the zone'), 'Well');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Create the zone' }));
  expect(await screen.findByRole('button', { name: 'Well (M0002)' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Check' }));
  expect(onCheck.mock.lastCall?.[0]).toMatchObject([
    { values: [`poi:${lawIds.square}`, expect.stringMatching(/^poi:/)] },
  ]);
});
