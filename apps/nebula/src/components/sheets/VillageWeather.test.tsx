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

it('says the weather over the village', async () => {
  serve(air());
  renderNebula(<VillageWeather mark={village} body={body} />, {
    permissions: ['persistence.read'],
  });
  expect(
    await screen.findByText('10 °C, wind 36 km/h from the west, dust storm.'),
  ).toBeInTheDocument();
});

it('calls off the wall that is over it, and offers nothing to who may only look', async () => {
  serve(air({ walls: [wall] }));
  let gone = '';
  server.use(
    http.delete('*/api/weather/p1/dust-walls/:id', ({ params }) => {
      gone = String(params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const { unmount } = renderNebula(<VillageWeather mark={village} body={body} />, {
    permissions: ['persistence.read', 'weather.dustWall'],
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
