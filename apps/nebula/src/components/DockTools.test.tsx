import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { useView } from '~/stores/view';
import { DockTools } from './DockTools';

it('leads to every screen of the subject, the rare ones a click further, the account may open', async () => {
  useInProcessBff();
  renderNebula(<DockTools bodyId="planet" />, { permissions: ['simulation.view', 'law.write'] });
  // The laws open over the map; what has no place there keeps its screen.
  expect(await screen.findByRole('button', { name: 'Laws' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Import laws' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'More' }));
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
  expect(screen.getByRole('button', { name: 'Orders' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Stocks' })).not.toBeInTheDocument();
});

it('goes back in time over the economy, without what has no past', async () => {
  useInProcessBff();
  renderNebula(<DockTools bodyId="planet" />, {
    permissions: ['simulation.view'],
    view: { subject: 'economy' },
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Go back in time' }));
  expect(useView.getState().moment).toEqual({ days: 3, frame: null });
  expect(screen.queryByRole('button', { name: 'Transport' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Go back in time' }));
  expect(useView.getState().moment).toBeNull();
});

it('takes no room when there is nothing to offer', () => {
  renderNebula(<DockTools bodyId="planet" />, { view: { subject: 'nature' } });
  expect(screen.queryByRole('region')).not.toBeInTheDocument();
});
