import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { mark } from '~/test/fixtures';
import { renderNebula, world } from '~/test/render';
import { NpcSheet } from './NpcSheet';

const npc = mark({ id: 'n', kind: 'npc', name: 'Adele', live: true });
const walking = world({ states: new Map([['n', 'going_to_work']]) });

it('says what the NPC does, and lets a moderator send it somewhere', async () => {
  useInProcessBff();
  renderNebula(<NpcSheet mark={npc} where="Day" world={walking} />, {
    permissions: ['npc.view', 'npc.moderate'],
  });
  expect(await screen.findByText('Now: on the way to work')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Send somewhere' }));
  expect(useView.getState().sending).toEqual({ id: 'n', name: 'Adele' });
});

it('sends nobody when no client plays it, or without the right', async () => {
  useInProcessBff();
  renderNebula(<NpcSheet mark={{ ...npc, live: false }} where="Day" world={walking} />, {
    permissions: ['npc.view'],
  });
  expect(await screen.findByText('Nobody plays it at the moment.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Send somewhere' })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /sanctions/ })).not.toBeInTheDocument();
});
