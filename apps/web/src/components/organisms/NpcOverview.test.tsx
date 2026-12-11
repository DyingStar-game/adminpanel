import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { npcIds as ids } from '@dyingstar-admin/testing';
import { PermissionsContext } from '@/hooks/useCan';
import { useNpc } from '@/hooks/useNpcs';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { NpcOverview } from './NpcOverview';

const STUDIO = `http://npc-studio.test/#/npcs/${ids.alain}`;

function Overview({
  id,
  client = 'Cluster client',
  studioHref = null,
  onDeleted = vi.fn(),
}: {
  id: string;
  client?: string | null;
  studioHref?: string | null;
  onDeleted?: () => void;
}) {
  const npc = useNpc(id);
  if (!npc.data) return null;
  return (
    <NpcOverview detail={npc.data} client={client} studioHref={studioHref} onDeleted={onDeleted} />
  );
}

describe('NpcOverview', () => {
  it("shows the gateway's live state, current action and the client that plays it", async () => {
    useInProcessBff();
    renderWithProviders(<Overview id={ids.alain} studioHref={STUDIO} />);

    const facts = await screen.findByText('Current action');
    const action = facts.nextElementSibling;
    expect(action).toHaveTextContent('depot_store_item');
    expect(action).toHaveTextContent('Its client');
    expect(screen.getByText('FSM status').nextElementSibling).toHaveTextContent('at_work');
    expect(screen.getByText('Played by').nextElementSibling).toHaveTextContent('Cluster client');
    expect(screen.getByText('Keycloak account').nextElementSibling).toHaveTextContent('Ready');
    // How it lives is in the studio.
    expect(screen.getByRole('link', { name: /Manage in the studio/ })).toHaveAttribute(
      'href',
      STUDIO,
    );
    expect(screen.queryByText('Role')).not.toBeInTheDocument();
  });

  it("names another client's NPC, without a studio link, and its Keycloak account's error", async () => {
    useInProcessBff();
    renderWithProviders(<Overview id={ids.elise} client="player-kira" />);

    expect(await screen.findByText(/User exists with same username/)).toBeInTheDocument();
    expect(screen.getByText('Played by').nextElementSibling).toHaveTextContent('player-kira');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('resets its password after confirmation, then deletes it after typing the word', async () => {
    const bff = useInProcessBff();
    const onDeleted = vi.fn();
    renderWithProviders(<Overview id={ids.alain} onDeleted={onDeleted} />);

    await userEvent.click(await screen.findByRole('button', { name: 'Reset the password' }));
    const reset = screen.getByRole('alertdialog', { name: 'Reset the password of Alain Deloin?' });
    await userEvent.click(within(reset).getByRole('button', { name: 'Reset the password' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Delete Alain Deloin for good?' });
    await userEvent.type(within(dialog).getByLabelText('Type "delete" to confirm'), 'delete');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await vi.waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect(bff.npc.writes.map((w) => w.call)).toEqual([
      `POST /npcs/${ids.alain}/reset-credentials`,
      `DELETE /npcs/${ids.alain}`,
    ]);
  });

  it('offers a moderator the studio link only', async () => {
    useInProcessBff();
    renderWithProviders(
      <PermissionsContext.Provider value={['npc.view']}>
        <Overview id={ids.alain} studioHref={STUDIO} />
      </PermissionsContext.Provider>,
    );

    await screen.findByText('Current action');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Manage in the studio/ })).toBeInTheDocument();
  });
});
