import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { npcIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderNebula, world } from '~/test/render';
import { PersonSheet } from './PersonSheet';

it('knows someone who is not on the map', async () => {
  useInProcessBff();
  const at = (kind: 'npc' | 'village') => (
    <PersonSheet selection={{ kind, id: npcIds.berthe }} world={world()} />
  );
  const { unmount } = renderNebula(at('npc'), { permissions: ['npc.view'] });
  expect(await screen.findByRole('heading', { name: /Berthe/ })).toBeInTheDocument();
  unmount();
  renderNebula(at('village'));
  expect(screen.queryByRole('heading')).not.toBeInTheDocument();
});
