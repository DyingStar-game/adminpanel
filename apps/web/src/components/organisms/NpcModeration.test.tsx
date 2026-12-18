import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { npcIds as ids } from '@dyingstar-admin/testing';
import { PermissionsContext } from '@/hooks/useCan';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { NpcModeration } from './NpcModeration';

const camille = { id: ids.camille, displayName: 'Camille Roux' };
const alain = { id: ids.alain, displayName: 'Alain Deloin' };

describe('NpcModeration', () => {
  it('shows its silence, sanctions, connection and the interventions', async () => {
    useInProcessBff();
    renderWithProviders(<NpcModeration npc={camille} />);

    expect(await screen.findByText(/Silenced until/)).toBeInTheDocument();
    expect(screen.getByText(/dev-moderator · spam/)).toBeInTheDocument();
    expect(screen.getAllByText('Connected')).not.toHaveLength(0);
    const audit = screen.getByRole('table', { name: 'Interventions' });
    expect(within(audit).getByRole('row', { name: /quiet/ })).toHaveTextContent('spam');
  });

  it('silences it for a while, sends it home, and lifts the silence after confirmation', async () => {
    const bff = useInProcessBff();
    renderWithProviders(<NpcModeration npc={alain} />);

    const silence = await screen.findByRole('form', { name: 'Silence' });
    await userEvent.type(within(silence).getByLabelText('Reason'), 'spam');
    await userEvent.click(within(silence).getByRole('button', { name: 'Silence' }));
    const move = screen.getByRole('form', { name: 'Move' });
    const send = within(move).getByRole('button', { name: 'Send' });
    await vi.waitFor(() => expect(send).toBeEnabled());
    await userEvent.click(send);
    await vi.waitFor(() =>
      expect(bff.npc.writes).toEqual([
        { call: `POST /npcs/${ids.alain}/quiet`, body: { durationS: 900, reason: 'spam' } },
        { call: `POST /npcs/${ids.alain}/move`, body: { kind: 'go_home' } },
      ]),
    );
    await userEvent.click(await within(silence).findByRole('button', { name: 'Lift the silence' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Lift the silence of Alain Deloin?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lift the silence' }));
    await vi.waitFor(() =>
      expect(bff.npc.writes.at(-1)).toEqual({ call: `DELETE /npcs/${ids.alain}/quiet` }),
    );
  });

  it('needs a reason to sanction', async () => {
    const bff = useInProcessBff();
    renderWithProviders(<NpcModeration npc={alain} />);

    const sanctions = await screen.findByRole('form', { name: 'Sanctions' });
    const apply = within(sanctions).getByRole('button', { name: 'Apply' });
    expect(apply).toBeDisabled();
    await userEvent.type(within(sanctions).getByLabelText('Reason'), 'stuck in a wall');
    await userEvent.click(apply);
    await vi.waitFor(() =>
      expect(bff.npc.writes).toEqual([
        { call: `POST /npcs/${ids.alain}/kick`, body: { reason: 'stuck in a wall' } },
      ]),
    );
  });

  it('only shows the status to an account without npc.moderate', async () => {
    useInProcessBff();
    renderWithProviders(
      <PermissionsContext.Provider value={['npc.view']}>
        <NpcModeration npc={camille} />
      </PermissionsContext.Provider>,
    );

    await screen.findByText(/Silenced until/);
    expect(screen.queryByRole('form', { name: 'Silence' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Read its memory' })).not.toBeInTheDocument();
  });
});
