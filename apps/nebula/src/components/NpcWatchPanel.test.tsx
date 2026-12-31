import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { npcIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { mark } from '~/test/fixtures';
import { renderNebula, world } from '~/test/render';
import { NpcWatchPanel } from './NpcWatchPanel';

it('has every intervention, each leading to its NPC', async () => {
  useInProcessBff();
  const there = world({ marks: [mark({ id: npcIds.camille, kind: 'npc', name: 'Camille' })] });
  renderNebula(<NpcWatchPanel world={there} />, { permissions: ['npc.view'] });
  await userEvent.click(await screen.findByRole('button', { name: /Camille/ }));
  expect(useView.getState().selection).toEqual({ kind: 'npc', id: npcIds.camille });
});
