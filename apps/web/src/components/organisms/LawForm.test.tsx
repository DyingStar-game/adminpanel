import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  createLawCatalogue,
  createLawDataset,
  lawIds,
  simulationIds,
} from '@dyingstar-admin/testing';
import { PermissionsContext } from '@/hooks/useCan';
import { emptyLaw, lawToForm, type LawForm as Values } from '@/lib/laws';
import { lawFromTemplate } from '@/lib/lawTemplates';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { LawForm } from './LawForm';

const renderForm = (
  initial: Values,
  {
    law = null,
    permissions = ['law.write', 'law.enforce'],
  }: { law?: Parameters<typeof LawForm>[0]['law']; permissions?: string[] } = {},
) => {
  const onSaved = vi.fn();
  renderWithProviders(
    <PermissionsContext.Provider value={permissions}>
      <LawForm
        catalogue={createLawCatalogue()}
        initial={initial}
        law={law}
        onSaved={onSaved}
        onCancel={vi.fn()}
      />
    </PermissionsContext.Provider>,
  );
  return onSaved;
};
const save = () => userEvent.click(screen.getByRole('button', { name: 'Save' }));

describe('LawForm (ADR 0034)', () => {
  it('writes a ready-made law, in force after confirmation', async () => {
    const bff = useInProcessBff();
    const onSaved = renderForm(lawFromTemplate('depotParking', simulationIds.ares));
    await userEvent.click(screen.getByRole('switch'));
    await save();
    const dialog = await screen.findByRole('alertdialog', { name: 'Put this law in force?' });
    expect(bff.law.writes).toEqual([]);
    expect(await within(dialog).findByText('Zone: Cargo depot')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Put in force' }));
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(bff.law.writes[0]?.body).toMatchObject({
      act: 'parking',
      enforced: true,
      exemptions: [{ type: 'authorization', code: 'depot-parking' }],
    });
  });

  it('rewards an act that does good, and only that', async () => {
    const bff = useInProcessBff();
    renderForm(lawFromTemplate('depotParking', simulationIds.ares));
    await userEvent.click(screen.getByRole('combobox', { name: 'Act' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Bringing back lost goods' }));
    expect(screen.queryByRole('group', { name: 'Offence 1' })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Rewarded when' })).toBeInTheDocument();
    expect(screen.getByLabelText('Times remembered for (days)')).toBeInTheDocument();
    const time = screen.getByRole('group', { name: 'Time 1' });
    await userEvent.click(within(time).getByRole('combobox', { name: 'Reward' }));
    const offered = await screen.findAllByRole('option');
    expect(offered.map((o) => o.textContent)).toEqual(['Reward', 'Gain of standing']);
    await userEvent.keyboard('{Escape}');
    await save();
    await vi.waitFor(() => expect(bff.law.writes).toHaveLength(1));
    expect(bff.law.writes[0]?.body).toMatchObject({
      act: 'return',
      subjects: ['player'],
      steps: [[{ type: 'reward', amount: 100 }]],
    });
  });

  it('shows by its field what is missing, and saves nothing', async () => {
    const bff = useInProcessBff();
    renderForm({ ...emptyLaw(simulationIds.ares), act: 'driving' });
    await save();
    expect(await screen.findByText(/say when it is an offence/)).toBeInTheDocument();
    expect(screen.getAllByText('Needed')).toHaveLength(2);
    expect(bff.law.writes).toEqual([]);
  });

  it('builds conditions, sanctions and exemptions from the catalogue', async () => {
    const bff = useInProcessBff();
    const onSaved = renderForm({
      ...lawFromTemplate('speeding', simulationIds.ares),
      conditions: [],
    });
    await userEvent.click(screen.getByRole('button', { name: 'Add a condition' }));
    const condition = () => screen.getByRole('group', { name: 'Condition 1' });
    await userEvent.click(within(condition()).getByRole('combobox', { name: 'What is looked at' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Headlights on' }));
    await userEvent.click(within(condition()).getByRole('button', { name: 'No' }));

    await userEvent.click(screen.getByRole('button', { name: 'Remove offence 2' }));
    const first = screen.getByRole('group', { name: 'Offence 1' });
    await userEvent.click(within(first).getByRole('button', { name: 'Add a sanction' }));
    const amount = within(first).getByLabelText('Amount (credits)');
    await userEvent.clear(amount);
    await userEvent.type(amount, '75');

    await userEvent.click(screen.getByRole('button', { name: 'Add an exemption' }));
    await userEvent.click(screen.getByRole('combobox', { name: 'Who' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Members of the power' }));
    await save();
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(bff.law.writes[0]?.body).toMatchObject({
      conditions: [{ attribute: 'lights', op: 'one_of', values: ['no'] }],
      steps: [[{ type: 'warning' }, { type: 'fine', amount: 75 }]],
      exemptions: [{ type: 'member' }],
      enforced: false,
    });
  });

  it('says while it is written what does not hold together', async () => {
    const bff = useInProcessBff();
    bff.law.data.review.push({ code: 'milder_repeat', severity: 'warning' });
    renderForm(lawFromTemplate('depotParking', simulationIds.ares));
    expect(await screen.findByText(/costs less than the time before/)).toBeInTheDocument();
  });

  it('bears on places, or on a whole power below', async () => {
    useInProcessBff();
    renderForm({ ...lawFromTemplate('depotParking', simulationIds.ares), scope: 'only' });
    const places = screen.getByRole('group', { name: 'Places' });
    expect(await within(places).findByRole('button', { name: 'Tarsis (country)' })).toBeVisible();
    expect(within(places).getByRole('button', { name: 'C0001' })).toBeVisible();
    expect(within(places).queryByRole('button', { name: /commune/ })).toBeNull();
  });

  it('drops what another act does not measure', async () => {
    useInProcessBff();
    renderForm(lawFromTemplate('depotParking', simulationIds.ares));
    expect(screen.getByRole('group', { name: 'Condition 1' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('combobox', { name: 'Act' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Damaging something' }));
    expect(screen.queryByRole('group', { name: 'Condition 1' })).toBeNull();
    expect(screen.queryByLabelText('Time to put it right (minutes)')).toBeNull();
  });

  it('amends a law on trial as a narrator, sending only the change', async () => {
    const bff = useInProcessBff();
    const law = createLawDataset().laws.find((l) => l.id === lawIds.damage) ?? null;
    if (!law) throw new Error('No fixture law');
    const onSaved = renderForm(lawToForm(law), { law, permissions: ['law.write'] });
    expect(screen.queryByRole('switch')).toBeNull();
    const memory = screen.getByLabelText('Offences remembered for (days)');
    await userEvent.clear(memory);
    await userEvent.type(memory, '7');
    await save();
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(bff.law.writes).toEqual([
      { call: `PATCH /laws/${lawIds.damage}`, body: { memoryDays: 7 } },
    ]);
  });
});
