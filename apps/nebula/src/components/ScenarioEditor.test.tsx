import { expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { eventKind, planOf } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { ScenarioEditor } from './ScenarioEditor';

const kinds = ['Visit', 'Wall'].map((id) => eventKind(id, { plan: planOf() }));
const show = (steps: { kind: string; after: number }[]) => {
  const onSave = vi.fn();
  renderNebula(
    <ScenarioEditor
      scenario={{ id: '1', name: 'Clampdown', steps }}
      kinds={kinds}
      pending={false}
      failed={false}
      onSave={onSave}
      onClose={() => undefined}
    />,
  );
  return onSave;
};
const click = (name: string, within_: { getByRole: typeof screen.getByRole } = screen) =>
  userEvent.click(within_.getByRole('button', { name }));

it('changes the order, the delays and the steps', async () => {
  const onSave = show([
    { kind: 'Visit', after: 0 },
    { kind: 'Wall', after: 7200 },
  ]);
  const wall = await screen.findByRole('listitem', { name: 'Wall' });
  expect(within(wall).getByRole('spinbutton')).toHaveValue(2);
  await userEvent.selectOptions(within(wall).getByRole('combobox'), 'days');
  await click('Move up', within(wall));
  await click('Wall');
  const last = screen.getAllByRole('listitem', { name: 'Wall' }).at(-1);
  if (last) await click('Take out', within(last));
  await click('Save');
  expect(onSave).toHaveBeenCalledWith({
    name: 'Clampdown',
    steps: [
      { kind: 'Wall', after: 172_800 },
      { kind: 'Visit', after: 0 },
    ],
  });
});

it('is not saved empty, without a name, or longer than the simulator plans ahead', async () => {
  show([{ kind: 'Visit', after: 31 * 86_400 }]);
  expect(await screen.findByRole('alert')).toHaveTextContent('30 days at most');
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  await userEvent.clear(screen.getByRole('spinbutton'));
  expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  await userEvent.clear(screen.getByRole('textbox'));
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  await userEvent.type(screen.getByRole('textbox'), 'x');
  await click('Take out');
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
});
