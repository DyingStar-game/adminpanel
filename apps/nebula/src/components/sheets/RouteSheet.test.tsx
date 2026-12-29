import { expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '@/test/server';
import type { Network } from '~/lib/marks';
import { useView } from '~/stores/view';
import { network, village } from '~/test/fixtures';
import { renderNebula, world } from '~/test/render';
import { RouteSheet } from './RouteSheet';

const route = {
  id: 'r1',
  fromVillageId: 'a',
  toVillageId: 'b',
  distanceM: 17_000,
  active: true,
} as Network['routes'][number];
const linked = world({ network: network({ villages: [village('a'), village('b')] }) });

it('cuts the route after its effect was read', async () => {
  const cut = vi.fn();
  server.use(
    http.delete('*/api/simulation/travel-routes/r1', () => {
      cut();
      return new HttpResponse(null, { status: 204 });
    }),
  );
  renderNebula(<RouteSheet route={route} world={linked} />, {
    permissions: ['simulation.manage'],
    view: { selection: { kind: 'route', id: 'r1' } },
  });
  expect(await screen.findByText(/17 km by road/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Cut this route' }));
  expect(cut).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Yes, cut it' }));
  await waitFor(() => expect(useView.getState().selection).toBeNull());
  expect(cut).toHaveBeenCalledOnce();
});

it('only shows it to who may not manage', async () => {
  renderNebula(<RouteSheet route={route} world={linked} />);
  await screen.findByText(/by road/);
  expect(screen.queryByRole('button', { name: 'Cut this route' })).not.toBeInTheDocument();
});
