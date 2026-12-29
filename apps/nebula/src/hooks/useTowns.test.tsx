import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { directionOf } from '@dyingstar-admin/schemas';
import { ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { useTowns } from './useTowns';

const NEAR = [{ id: 'village', at: directionOf(10, 20) }];
function Probe() {
  const towns = useTowns(ids.planet, NEAR);
  return <output>{towns.map((t) => t.id).join() || 'none'}</output>;
}

it('reads the villages one is close to', async () => {
  useInProcessBff();
  renderNebula(<Probe />, { permissions: ['persistence.read'] });
  expect(await screen.findByText('village')).toBeInTheDocument();
});

it('reads nothing the account may not see', async () => {
  useInProcessBff();
  renderNebula(<Probe />);
  expect(await screen.findByText('none')).toBeInTheDocument();
});
