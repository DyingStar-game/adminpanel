import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { npcIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { mark } from '~/test/fixtures';
import { renderNebula, world } from '~/test/render';
import { NpcSheet } from './NpcSheet';

const id = npcIds.camille;
const npc = mark({ id, kind: 'npc', name: 'Adele', live: true });
const walking = world({ states: new Map([[id, 'going_to_work']]) });

it('says what the NPC does and who it was, and lets a moderator send it or step in', async () => {
  useInProcessBff();
  renderNebula(<NpcSheet id={id} mark={npc} where="Day" world={walking} />, {
    permissions: ['npc.view', 'npc.moderate'],
  });
  expect(await screen.findByText('Now: on the way to work')).toBeInTheDocument();
  expect(await screen.findByText('Formerly Camille Dubois.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Send somewhere' }));
  expect(useView.getState().sending).toEqual({ id, name: 'Adele' });
  await userEvent.click(screen.getByRole('button', { name: 'Step in' }));
  expect(await screen.findByRole('region', { name: 'Step in' })).toBeInTheDocument();
});

it('offers nothing when no client plays it, or without the right', async () => {
  useInProcessBff();
  renderNebula(<NpcSheet id={id} mark={{ ...npc, live: false }} where="Day" world={walking} />, {
    permissions: ['npc.view'],
  });
  expect(await screen.findByText('Nobody plays it at the moment.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Send somewhere' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Step in' })).not.toBeInTheDocument();
});
