import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { useInProcessBff } from '@/test/bff';
import { renderNebula, world } from '~/test/render';
import { Overlay } from './Overlay';

it.each([
  ['orders', 'Orders'],
  ['missions', 'Missions'],
  ['market', 'Market'],
  ['journal', 'The journal'],
  ['laws', 'Laws'],
  ['build', 'Build'],
  ['unpaid', 'Unpaid taxes'],
  ['announce', 'Announce to players'],
  ['doings', 'What players do'],
  ['money', 'Money and taxes'],
  ['corporations', 'Corporations'],
  ['treasury', 'Treasury'],
  ['offences', 'Offences'],
  ['authorizations', 'Authorizations'],
  ['zones', 'Zones'],
] as const)('opens %s over the list', async (desk, name) => {
  useInProcessBff();
  renderNebula(<Overlay world={world()} bodies={[]} />, { view: { desk } });
  expect(await screen.findByRole('region', { name })).toBeInTheDocument();
});

it('leaves the list alone otherwise', () => {
  renderNebula(<Overlay world={world()} bodies={[]} />);
  expect(screen.queryByRole('region')).not.toBeInTheDocument();
});
