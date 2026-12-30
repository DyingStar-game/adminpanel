import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createDataset, createDiscoveries, ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { PlaceNameSheet } from './PlaceNameSheet';

it('is decided by who may, with the panel’s own form', async () => {
  useInProcessBff([...createDataset(), ...createDiscoveries()]);
  const { unmount } = renderNebula(<PlaceNameSheet id={ids.discoveryEcho} bodies={[]} />, {
    permissions: ['persistence.read'],
  });
  expect(await screen.findByText(/who proposes this name/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
  unmount();
  renderNebula(<PlaceNameSheet id={ids.discoveryEcho} bodies={[]} />, {
    permissions: ['persistence.read', 'persistence.write', 'social.notify'],
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Refuse' }));
  expect(await screen.findByRole('dialog')).toBeInTheDocument();
});

it('goes on to the next once decided', async () => {
  useInProcessBff([...createDataset(), ...createDiscoveries()]);
  renderNebula(<PlaceNameSheet id="gone" bodies={[]} />, { permissions: ['persistence.read'] });
  expect(await screen.findByRole('button', { name: 'Next one' })).toBeInTheDocument();
});
