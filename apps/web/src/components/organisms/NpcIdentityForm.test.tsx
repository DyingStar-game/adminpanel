import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { zNpc } from '@dyingstar-admin/contracts/npc';
import { createNpcDataset, npcIds as ids } from '@dyingstar-admin/testing';
import { PermissionsContext } from '@/hooks/useCan';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { NpcIdentityForm } from './NpcIdentityForm';

const data = createNpcDataset();
const npcOf = (id: string) => {
  const npc = data.npcs.find((n) => n.id === id);
  if (!npc) throw new Error('fixture missing');
  return zNpc.parse(npc);
};

describe('NpcIdentityForm', () => {
  it('saves only what changed of who it is, at the gateway', async () => {
    const bff = useInProcessBff();
    renderWithProviders(<NpcIdentityForm npc={npcOf(ids.camille)} />);

    const save = screen.getByRole('button', { name: 'Save the identity' });
    expect(save).toBeDisabled();
    await userEvent.clear(screen.getByLabelText('First name'));
    await userEvent.type(screen.getByLabelText('First name'), 'Cami');
    await userEvent.type(screen.getByLabelText('Notes'), 'Seen near the depot');
    await vi.waitFor(() => expect(save).toBeEnabled());
    await userEvent.click(save);

    await vi.waitFor(() =>
      expect(bff.npc.writes).toEqual([
        {
          call: `PATCH /npcs/${ids.camille}`,
          body: { firstName: 'Cami', notes: 'Seen near the depot' },
        },
      ]),
    );
  });

  it('asks for both names', async () => {
    useInProcessBff();
    renderWithProviders(<NpcIdentityForm npc={npcOf(ids.alain)} />);

    await userEvent.clear(screen.getByLabelText('Last name'));

    expect(await screen.findByText('Required.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save the identity' })).toBeDisabled();
  });

  it('is read only for a moderator', () => {
    useInProcessBff();
    renderWithProviders(
      <PermissionsContext.Provider value={['npc.view']}>
        <NpcIdentityForm npc={npcOf(ids.alain)} />
      </PermissionsContext.Provider>,
    );

    expect(screen.getByLabelText('First name')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save the identity' })).not.toBeInTheDocument();
  });
});
