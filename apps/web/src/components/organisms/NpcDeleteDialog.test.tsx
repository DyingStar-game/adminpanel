import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { npcIds as ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { NpcDeleteDialog } from './NpcDeleteDialog';

const selected = [
  { id: ids.alain, displayName: 'Alain Deloin' },
  { id: ids.elise, displayName: 'Élise Garnier' },
];

describe('NpcDeleteDialog', () => {
  it('deletes the selected NPCs once the word is typed', async () => {
    const bff = useInProcessBff();
    const onClose = vi.fn();
    const onDone = vi.fn();
    renderWithProviders(<NpcDeleteDialog selected={selected} onClose={onClose} onDone={onDone} />);

    const dialog = screen.getByRole('alertdialog', { name: 'Delete these NPCs for good?' });
    expect(dialog).toHaveTextContent('Alain Deloin, Élise Garnier');
    const confirm = within(dialog).getByRole('button', { name: 'Delete' });
    expect(confirm).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText('Type "delete" to confirm'), 'delete');
    await userEvent.click(confirm);

    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onDone).toHaveBeenCalled();
    expect(bff.npc.writes).toEqual([
      { call: 'POST /npcs/bulk-delete', body: { ids: [ids.alain, ids.elise] } },
    ]);
    expect(bff.npc.data.npcs).toHaveLength(3);
  });

  it('sends nothing when cancelled', async () => {
    const bff = useInProcessBff();
    const onClose = vi.fn();
    renderWithProviders(<NpcDeleteDialog selected={selected} onClose={onClose} onDone={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalled();
    expect(bff.npc.writes).toEqual([]);
  });
});
