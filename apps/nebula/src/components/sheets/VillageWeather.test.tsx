import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { server } from '@/test/server';
import type { Body } from '~/lib/bodies';
import { mark } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { VillageWeather } from './VillageWeather';

const flat = [0, 0];
const air = (over = {}) => ({
  at: 1000,
  grid: {
    columns: 2,
    rows: 1,
    windEast: [10, 10],
    windNorth: flat,
    temperature: [-20, 40],
    dust: [3, 3],
    rain: flat,
  },
  systems: [],
  walls: [],
  ...over,
});
const serve = (weather: object) =>
  server.use(
    http.get('*/api/panel', () =>
      HttpResponse.json({
        environment: 'test',
        gameServerName: 'Test',
        services: ['weather', 'persistence'],
        npcStudioUrl: null,
      }),
    ),
    http.get('*/api/weather/:body', () => HttpResponse.json(weather)),
  );
const body = { id: 'p1', radius: 6e6 } as Body;
/** On the equator, where the wall below is born. */
const village = mark({ id: 'v1', name: 'M0001', at: [1, 0, 0] });
const wall = {
  id: 'w1',
  lat: 0,
  lon: 0,
  east: 1,
  north: 0,
  speed: 15,
  length: 20_000,
  height: 1500,
  bornAt: 900,
  diesAt: 2000,
};

it('says the weather, and calls a wall of dust once its effect was read', async () => {
  serve(air());
  let asked: unknown;
  server.use(
    http.post('*/api/weather/p1/dust-walls', async ({ request }) => {
      asked = await request.json();
      serve(air({ walls: [{ ...wall, bornAt: 1000, lon: 0.03 }] }));
      return HttpResponse.json({ wall, reachesAt: 1180 }, { status: 201 });
    }),
  );
  renderNebula(<VillageWeather mark={village} body={body} />, {
    permissions: ['persistence.read', 'persistence.write'],
  });
  expect(
    await screen.findByText('10 °C, wind 36 km/h from the west, dust storm.'),
  ).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Call a wall of dust' }));
  expect(asked).toBeUndefined();
  expect(screen.getByText(/reaches M0001 in 3 minutes/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Call it' }));
  expect(await screen.findByText(/gets here in 4 min/)).toBeInTheDocument();
  expect(asked).toEqual({ village: 'v1' });
  // One at a time.
  expect(screen.queryByRole('button', { name: 'Call a wall of dust' })).not.toBeInTheDocument();
});

it('calls off the wall that is over it, and offers nothing to who may only look', async () => {
  serve(air({ walls: [wall] }));
  let gone = '';
  server.use(
    http.delete('*/api/items/:id', ({ params }) => {
      gone = String(params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const { unmount } = renderNebula(<VillageWeather mark={village} body={body} />, {
    permissions: ['persistence.read', 'persistence.delete'],
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Call it off' }));
  await userEvent.click(screen.getByRole('button', { name: 'Make it vanish' }));
  await expect.poll(() => gone).toBe('w1');
  unmount();
  renderNebula(<VillageWeather mark={village} body={body} />, {
    permissions: ['persistence.read'],
  });
  expect(await screen.findByText('A wall of dust is over it.')).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
