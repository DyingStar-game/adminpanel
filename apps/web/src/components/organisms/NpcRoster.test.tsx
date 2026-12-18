import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { npcIds as ids } from '@dyingstar-admin/testing';
import { PermissionsContext } from '@/hooks/useCan';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { NpcRoster } from './NpcRoster';

const props = {
  page: 1,
  onPageChange: vi.fn(),
  selected: [],
  onSelectedChange: vi.fn(),
  onOpenNpc: vi.fn(),
};

describe('NpcRoster', () => {
  it('lists the NPCs with their client, live state and current action', async () => {
    useInProcessBff();
    const onOpenNpc = vi.fn();
    renderWithProviders(
      <NpcRoster {...props} filters={{}} onFiltersChange={vi.fn()} onOpenNpc={onOpenNpc} />,
    );

    const table = await screen.findByRole('table', { name: 'NPC roster' });
    const alain = await within(table).findByRole('row', { name: /Alain Deloin/ });
    expect(alain).toHaveTextContent('Cluster client');
    expect(alain).toHaveTextContent('Connected');
    expect(alain).toHaveTextContent('depot_store_item');
    const camille = within(table).getByRole('row', { name: /Camille Roux/ });
    expect(camille).toHaveTextContent('take_a_walk');
    expect(camille).toHaveTextContent('Manual');
    expect(within(table).getByRole('row', { name: /Berthe Morel/ })).toHaveTextContent(
      'Not played',
    );
    // A player's NPC: its token's label.
    expect(within(table).getByRole('row', { name: /Élise Garnier/ })).toHaveTextContent(
      'player-kira',
    );
    expect(screen.getByText('1–5 of 5')).toBeInTheDocument();
    await userEvent.click(within(alain).getByRole('button', { name: 'Alain Deloin' }));
    expect(onOpenNpc).toHaveBeenCalledWith(ids.alain);
  });

  it('filters by gateway token and selects rows for a bulk action', async () => {
    useInProcessBff();
    const onFiltersChange = vi.fn();
    const onSelectedChange = vi.fn();
    renderWithProviders(
      <NpcRoster
        {...props}
        filters={{ online: 'false' }}
        onFiltersChange={onFiltersChange}
        onSelectedChange={onSelectedChange}
      />,
    );

    const table = await screen.findByRole('table', { name: 'NPC roster' });
    expect(await within(table).findByRole('row', { name: /Denis Faure/ })).toBeInTheDocument();
    expect(within(table).queryByRole('row', { name: /Alain Deloin/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Denis Faure' }));
    expect(onSelectedChange).toHaveBeenLastCalledWith([
      { id: ids.denis, displayName: 'Denis Faure' },
    ]);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select the page' }));
    expect(onSelectedChange).toHaveBeenLastCalledWith([
      { id: ids.berthe, displayName: 'Berthe Morel' },
      { id: ids.denis, displayName: 'Denis Faure' },
      { id: ids.elise, displayName: 'Élise Garnier' },
    ]);
    await userEvent.click(screen.getByRole('combobox', { name: 'Gateway token' }));
    await userEvent.click(await screen.findByRole('option', { name: 'player-kira' }));
    expect(onFiltersChange).toHaveBeenCalledWith({ online: 'false', token: ids.playerToken });
  });

  it("links the cluster client's NPCs to the studio, never another client's", async () => {
    useInProcessBff();
    renderWithProviders(
      <PermissionsContext.Provider value={['npc.view']}>
        <NpcRoster {...props} filters={{}} onFiltersChange={vi.fn()} />
      </PermissionsContext.Provider>,
    );

    const table = await screen.findByRole('table', { name: 'NPC roster' });
    const denis = await within(table).findByRole('row', { name: /Denis Faure/ });
    expect(
      await within(denis).findByRole('link', { name: /Open Denis Faure in the studio/ }),
    ).toHaveAttribute('href', `http://npc-studio.test/#/npcs/${ids.denis}`);
    const elise = within(table).getByRole('row', { name: /Élise Garnier/ });
    expect(within(elise).queryByRole('link')).not.toBeInTheDocument();
    // Pausing is the studio's: no such button here.
    expect(screen.queryByRole('button', { name: /Pause|Resume/ })).not.toBeInTheDocument();
  });
});
