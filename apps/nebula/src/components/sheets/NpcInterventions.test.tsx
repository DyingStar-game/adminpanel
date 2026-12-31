import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { npcIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { NpcInterventions } from './NpcInterventions';

it('sanctions with a reason only, its effect read first; a ban is an admin’s', async () => {
  const { npc } = useInProcessBff();
  renderNebula(<NpcInterventions id={npcIds.alain} name="Alain" />, {
    permissions: ['npc.moderate'],
  });
  const quarantine = await screen.findByRole('button', { name: 'Quarantine' });
  expect(quarantine).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Ban' })).not.toBeInTheDocument();
  await userEvent.type(screen.getByRole('textbox'), 'Blocks the door');
  await userEvent.click(quarantine);
  expect(screen.getByText(/does not come back until an admin/)).toBeInTheDocument();
  expect(npc.writes).toHaveLength(0);
  await userEvent.click(screen.getByRole('button', { name: 'Quarantine' }));
  expect(await screen.findByText('In quarantine.')).toBeInTheDocument();
  expect(screen.getAllByText(/Blocks the door/).length).toBeGreaterThan(0);
  // Lifting it is an admin's.
  expect(screen.queryByRole('button', { name: 'Lift' })).not.toBeInTheDocument();
});

it('lifts a silence', async () => {
  useInProcessBff();
  renderNebula(<NpcInterventions id={npcIds.camille} name="Camille" />, {
    permissions: ['npc.moderate'],
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Lift' }));
  expect(await screen.findByRole('button', { name: 'Silence 10 min' })).toBeInTheDocument();
});
