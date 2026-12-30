import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { BuildPanel } from './BuildPanel';

it('finds what to build by name, then waits for the ground', async () => {
  useInProcessBff();
  renderNebula(<BuildPanel />, { permissions: ['persistence.read', 'persistence.write'] });
  await userEvent.type(await screen.findByRole('searchbox'), 'spawnbuilding');
  await userEvent.click(await screen.findByRole('button', { name: /^Spawnbuilding/ }));
  expect(useView.getState().placing).toMatchObject({
    act: 'new',
    at: null,
    scene: { scenename: 'scenes/_universe/buildings/spawnbuilding.tscn' },
  });
});
