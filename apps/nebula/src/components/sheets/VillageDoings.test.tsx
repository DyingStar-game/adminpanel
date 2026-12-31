import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { simulationIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { VillageDoings } from './VillageDoings';

it('tells what was last done there, and leads to the rest', async () => {
  useInProcessBff();
  renderNebula(<VillageDoings id={simulationIds.m0002} />, {
    permissions: ['simulation.view', 'social.moderate'],
  });
  expect(await screen.findAllByRole('listitem')).toHaveLength(2);
  await userEvent.click(screen.getByRole('button', { name: 'Everywhere else' }));
  expect(useView.getState().desk).toBe('doings');
});

it('takes no room where nothing was', async () => {
  const { universesimulator } = useInProcessBff();
  renderNebula(<VillageDoings id={simulationIds.f0003} />, {
    permissions: ['simulation.view', 'social.moderate'],
  });
  await expect.poll(() => universesimulator.tokens.length).toBeGreaterThan(0);
  expect(screen.queryByRole('list')).not.toBeInTheDocument();
});
