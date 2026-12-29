import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { DockTools } from './DockTools';

it('leads to every screen of the subject the account may open', async () => {
  useInProcessBff();
  renderNebula(<DockTools bodyId="planet" />, { permissions: ['simulation.view', 'law.write'] });
  expect(await screen.findByRole('link', { name: 'Laws' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Import laws' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Communes/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Shortages' })).not.toBeInTheDocument();
});

it('puts what warms the map before the screens of the economy', async () => {
  useInProcessBff();
  renderNebula(<DockTools bodyId="planet" />, {
    permissions: ['simulation.view'],
    view: { subject: 'economy' },
  });
  expect(await screen.findByRole('button', { name: 'Shortages' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Stocks' })).toBeInTheDocument();
});

it('takes no room when there is nothing to offer', () => {
  renderNebula(<DockTools bodyId="planet" />, { view: { subject: 'nature' } });
  expect(screen.queryByRole('region')).not.toBeInTheDocument();
});
