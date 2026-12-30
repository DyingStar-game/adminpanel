import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createUniversesimulatorDataset, npcIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { NotableLine } from './NotableLine';

const [elder, , child] = createUniversesimulatorDataset().notables;
if (!elder || !child) throw new Error('The fixtures have notables');

it('leads to the character of the game that is them', async () => {
  useInProcessBff();
  renderNebula(<NotableLine notable={elder} years={3} />, { permissions: ['npc.view'] });
  await userEvent.click(await screen.findByRole('button'));
  expect(useView.getState().selection).toEqual({ kind: 'npc', id: npcIds.alain });
});

it('has an age and no name without a body in the game', async () => {
  useInProcessBff();
  renderNebula(<NotableLine notable={child} years={3} />, { permissions: ['npc.view'] });
  expect(await screen.findByText('5 years old')).toBeInTheDocument();
  expect(screen.getByText(/^born here/)).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
