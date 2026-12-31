import { useForm } from 'react-hook-form';
import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createLawCatalogue } from '@dyingstar-admin/testing';
import { emptyLaw, newSanction, type LawForm } from '@/lib/laws';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { LawStepField } from './LawStepField';

const catalogue = createLawCatalogue();

function Harness({ values }: { values: Partial<LawForm> }) {
  const form = useForm<LawForm>({ defaultValues: { ...emptyLaw(), ...values } });
  return <LawStepField form={form} catalogue={catalogue} step={0} last onRemove={undefined} />;
}

it('asks what each sanction needs', async () => {
  useInProcessBff();
  renderWithProviders(
    <Harness values={{ steps: [{ sanctions: [newSanction({ type: 'fine', per: 'hour' })] }] }} />,
  );
  expect(await screen.findByLabelText('Credits per h')).toHaveValue(1);
  await userEvent.click(screen.getByRole('combobox', { name: 'Grows with' }));
  await userEvent.click(await screen.findByRole('option', { name: 'Nothing: fixed' }));
  expect(screen.queryByLabelText('Credits per h')).toBeNull();
  await userEvent.click(screen.getByRole('combobox', { name: 'Sanction' }));
  await userEvent.click(await screen.findByRole('option', { name: 'Loss of standing' }));
  expect(screen.getByLabelText('Points lost')).toHaveValue(1);
  expect(screen.queryByRole('button', { name: 'Remove offence 1' })).toBeNull();
});
