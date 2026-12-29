import { expect, it } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { simulationIds as ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { server } from '@/test/server';
import { network, stock, village } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { useView } from '~/stores/view';
import { TimeBar } from './TimeBar';

const START = { days: 1, frame: null };

let today = network();

function Bar() {
  const moment = useView((s) => s.moment);
  return moment && <TimeBar moment={moment} network={today} />;
}
const show = () =>
  renderNebula(<Bar />, {
    permissions: ['simulation.view'],
    view: { subject: 'economy', moment: START },
  });

it('moves through time, says where it stands, and comes back to now', async () => {
  const { data } = useInProcessBff().universesimulator;
  const depots = data.warehouses.filter((w) => w.villageId === ids.m0002).map((w) => w.id);
  const resourceId = data.levels.find((l) => depots.includes(l.warehouseId))?.resourceId ?? '';
  today = network({ villages: [village(ids.m0002, [stock({ resourceId, minThreshold: 1e9 })])] });
  show();
  const slider = await screen.findByRole('slider', { name: 'Instant shown' });
  expect(slider).toHaveValue('23');
  expect(screen.getByRole('status')).toHaveTextContent(/\d{2}.* · 1 village short/);
  fireEvent.change(slider, { target: { value: '3' } });
  expect(useView.getState().moment).toEqual({ days: 1, frame: 3 });
  await userEvent.click(screen.getByRole('button', { name: 'Back to now' }));
  expect(useView.getState().moment).toBeNull();
});

it('plays from the start once at the end, and stops when asked', async () => {
  useInProcessBff();
  show();
  await userEvent.click(await screen.findByRole('button', { name: 'Play' }));
  await waitFor(() => expect(useView.getState().moment?.frame).toBeGreaterThan(1));
  await userEvent.click(screen.getByRole('button', { name: 'Pause' }));
  expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
});

it('says so when the simulator does not answer', async () => {
  useInProcessBff();
  server.use(http.get('*/api/simulation/past', () => new HttpResponse(null, { status: 503 })));
  show();
  expect(await screen.findByText(/does not answer/)).toBeInTheDocument();
});
