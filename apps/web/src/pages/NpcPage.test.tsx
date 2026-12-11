import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { npcIds as ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { NpcPage } from './NpcPage';

const handlers = () => ({
  onSearchChange: vi.fn(),
  onBack: vi.fn(),
  onDeleted: vi.fn(),
});

describe('NpcPage (ADR 0031, 0033)', () => {
  it('heads with the NPC and opens on its overview; tabs go through the URL state', async () => {
    useInProcessBff();
    const props = handlers();
    renderWithProviders(<NpcPage npcId={ids.alain} search={{ tab: 'overview' }} {...props} />);

    expect(await screen.findByRole('heading', { name: 'Alain Deloin' })).toBeInTheDocument();
    expect(screen.getByText('Current action').nextElementSibling).toHaveTextContent(
      'depot_store_item',
    );
    await userEvent.click(screen.getByRole('tab', { name: 'Moderation' }));
    expect(props.onSearchChange).toHaveBeenCalledWith({ tab: 'moderation' });
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(props.onBack).toHaveBeenCalled();
  });

  it("links the cluster client's NPC to its page in the studio; the client's tabs are gone", async () => {
    useInProcessBff();
    renderWithProviders(<NpcPage npcId={ids.alain} search={{ tab: 'overview' }} {...handlers()} />);

    await screen.findByRole('heading', { name: 'Alain Deloin' });
    const links = await screen.findAllByRole('link', { name: /Manage in the studio/ });
    expect(links[0]).toHaveAttribute('href', `http://npc-studio.test/#/npcs/${ids.alain}`);
    expect(links[0]).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('tab', { name: 'Identity' })).toBeInTheDocument();
    for (const gone of ['Routine', 'Tasks', 'Logs', 'Configuration']) {
      expect(screen.queryByRole('tab', { name: gone })).not.toBeInTheDocument();
    }
  });

  it('edits who it is from the Identity tab', async () => {
    const bff = useInProcessBff();
    renderWithProviders(<NpcPage npcId={ids.denis} search={{ tab: 'identity' }} {...handlers()} />);

    const notes = await screen.findByLabelText('Notes');
    await userEvent.type(notes, 'Night watch');
    await userEvent.click(screen.getByRole('button', { name: 'Save the identity' }));
    await vi.waitFor(() =>
      expect(bff.npc.writes).toEqual([
        { call: `PATCH /npcs/${ids.denis}`, body: { notes: 'Night watch' } },
      ]),
    );
  });

  it("shows another client's NPC with its moderation, and no studio link", async () => {
    useInProcessBff();
    const props = handlers();
    renderWithProviders(<NpcPage npcId={ids.elise} search={{ tab: 'moderation' }} {...props} />);

    expect(await screen.findByRole('heading', { name: 'Élise Garnier' })).toBeInTheDocument();
    expect((await screen.findAllByText('Quarantine'))[0]?.nextElementSibling).toHaveTextContent(
      'Yes',
    );
    expect(await screen.findByText('player-kira')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /studio/ })).not.toBeInTheDocument();
  });

  it('says when the NPC does not exist', async () => {
    useInProcessBff();
    renderWithProviders(
      <NpcPage
        npcId="c0ffee00-0000-4000-8000-0000000000ff"
        search={{ tab: 'overview' }}
        {...handlers()}
      />,
    );

    expect(await screen.findByText('This NPC does not exist (any more).')).toBeInTheDocument();
  });
});
