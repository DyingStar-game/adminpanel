import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { npcIds as ids } from '@dyingstar-admin/testing';
import { PermissionsContext } from '@/hooks/useCan';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { NpcsPage } from './NpcsPage';

describe('NpcsPage (ADR 0031, 0033)', () => {
  it('opens on the roster under the switch, and changes tab through the URL state', async () => {
    useInProcessBff();
    const onSearchChange = vi.fn();
    renderWithProviders(
      <NpcsPage
        search={{ tab: 'roster', page: 1 }}
        onSearchChange={onSearchChange}
        onOpenNpc={vi.fn()}
      />,
    );

    expect(await screen.findByRole('heading', { name: 'NPCs' })).toBeInTheDocument();
    expect(await screen.findByRole('switch', { name: 'NPCs in game: allowed' })).toBeChecked();
    expect(await screen.findByRole('row', { name: /Alain Deloin/ })).toBeInTheDocument();

    // The client's tabs are in its studio, linked from here.
    expect(screen.queryByRole('tab', { name: 'Routines' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Villages' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Cluster NPC studio/ })).toHaveAttribute(
      'href',
      'http://npc-studio.test/#/npcs',
    );
    await userEvent.click(screen.getByRole('tab', { name: 'Gateway tokens' }));
    expect(onSearchChange).toHaveBeenCalledWith({ tab: 'tokens', page: 1 });
  });

  it('lists the gateway tokens', async () => {
    useInProcessBff();
    renderWithProviders(
      <NpcsPage search={{ tab: 'tokens', page: 1 }} onSearchChange={vi.fn()} onOpenNpc={vi.fn()} />,
    );

    const table = await screen.findByRole('table', { name: 'Gateway tokens' });
    expect(await within(table).findByRole('row', { name: /cluster client/ })).toHaveTextContent(
      '4 / 40',
    );
  });

  it('shows the tab of the URL', async () => {
    useInProcessBff();
    renderWithProviders(
      <NpcsPage
        search={{ tab: 'activity', page: 1 }}
        onSearchChange={vi.fn()}
        onOpenNpc={vi.fn()}
      />,
    );

    expect(await screen.findByRole('list', { name: 'Events' })).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'NPC roster' })).not.toBeInTheDocument();
  });

  it('deletes the rows selected in the roster, after typing the word', async () => {
    const bff = useInProcessBff();
    renderWithProviders(
      <NpcsPage search={{ tab: 'roster', page: 1 }} onSearchChange={vi.fn()} onOpenNpc={vi.fn()} />,
    );

    await userEvent.click(await screen.findByRole('checkbox', { name: 'Select Alain Deloin' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Camille Roux' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete 2 selected…' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Delete these NPCs for good?' });
    await userEvent.type(within(dialog).getByLabelText('Type "delete" to confirm'), 'delete');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await vi.waitFor(() =>
      expect(bff.npc.writes).toEqual([
        { call: 'POST /npcs/bulk-delete', body: { ids: [ids.alain, ids.camille] } },
      ]),
    );
    // The selection is cleared once done.
    expect(await screen.findByRole('button', { name: 'Delete 0 selected…' })).toBeDisabled();
  });

  it('offers a moderator no deletion, the studio link still', async () => {
    useInProcessBff();
    renderWithProviders(
      <PermissionsContext.Provider value={['npc.view']}>
        <NpcsPage
          search={{ tab: 'roster', page: 1 }}
          onSearchChange={vi.fn()}
          onOpenNpc={vi.fn()}
        />
      </PermissionsContext.Provider>,
    );

    await screen.findByRole('row', { name: /Alain Deloin/ });
    expect(screen.queryByRole('button', { name: 'Delete 0 selected…' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Cluster NPC studio/ })).toBeInTheDocument();
  });
});
