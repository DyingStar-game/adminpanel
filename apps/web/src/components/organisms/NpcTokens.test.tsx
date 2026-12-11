import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { npcIds as ids } from '@dyingstar-admin/testing';
import { PermissionsContext } from '@/hooks/useCan';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { NpcTokens } from './NpcTokens';

describe('NpcTokens', () => {
  it('lists the tokens with their NPCs, grants and the cluster client marked', async () => {
    useInProcessBff();
    const onOpenToken = vi.fn();
    renderWithProviders(<NpcTokens onOpenToken={onOpenToken} />);

    const table = await screen.findByRole('table', { name: 'Gateway tokens' });
    const cluster = await within(table).findByRole('row', { name: /cluster client/ });
    expect(cluster).toHaveTextContent('Cluster client');
    expect(cluster).toHaveTextContent('4 / 40');
    expect(cluster).toHaveTextContent('social · Write');
    // Its token cannot be deleted from here: the service sets it at start.
    expect(within(cluster).getByRole('button', { name: 'Delete' })).toBeDisabled();
    const kira = within(table).getByRole('row', { name: /player-kira/ });
    expect(kira).toHaveTextContent('social · Read');
    await userEvent.click(within(kira).getByRole('button', { name: 'player-kira' }));
    expect(onOpenToken).toHaveBeenCalledWith(ids.playerToken);
  });

  it('creates a token and shows its key once', async () => {
    const bff = useInProcessBff();
    renderWithProviders(<NpcTokens onOpenToken={vi.fn()} />);

    await userEvent.click(await screen.findByRole('button', { name: 'New token' }));
    const dialog = screen.getByRole('dialog', { name: 'New gateway token' });
    await userEvent.type(within(dialog).getByLabelText('Label'), 'player-orin');
    await userEvent.click(within(dialog).getByRole('combobox', { name: 'Grant for economie' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Read' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create' }));

    const key = await screen.findByRole('dialog', { name: 'Key of player-orin' });
    expect(key).toHaveTextContent(/npcgw_/);
    expect(bff.npc.writes).toEqual([
      {
        call: 'POST /gateway-tokens',
        body: { label: 'player-orin', maxNpcs: 3, vehicles: false, services: { economie: 'read' } },
      },
    ]);
  });

  it('deletes a token with its NPCs once the word is typed', async () => {
    const bff = useInProcessBff();
    renderWithProviders(<NpcTokens onOpenToken={vi.fn()} />);

    const row = await screen.findByRole('row', { name: /player-kira/ });
    await userEvent.click(within(row).getByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Delete the token player-kira?' });
    expect(dialog).toHaveTextContent('Its 1 NPC is deleted with it');
    await userEvent.type(within(dialog).getByLabelText('Type "delete" to confirm'), 'delete');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await vi.waitFor(() => expect(bff.npc.data.tokens).toHaveLength(1));
    expect(bff.npc.data.npcs.some((n) => n.id === ids.elise)).toBe(false);
  });

  it('offers no change to a moderator', async () => {
    useInProcessBff();
    renderWithProviders(
      <PermissionsContext.Provider value={['npc.view']}>
        <NpcTokens onOpenToken={vi.fn()} />
      </PermissionsContext.Provider>,
    );

    await screen.findByRole('row', { name: /player-kira/ });
    expect(screen.queryByRole('button', { name: 'New token' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });
});
