import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { server } from '@/test/server';
import { renderNebula } from '~/test/render';
import { WeatherLegend } from './WeatherLegend';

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
const show = (layer: 'weather' | 'temperature') =>
  renderNebula(<WeatherLegend />, {
    permissions: ['persistence.read'],
    view: { bodyId: 'p1', subject: 'nature', layers: { nature: layer } },
  });

it('gives the coldest and the hottest of the body', async () => {
  serve(air());
  show('temperature');
  expect(await screen.findByText(/-20 °C.*40 °C/)).toBeInTheDocument();
});

it('says that the service is away', async () => {
  serve({});
  show('weather');
  expect(await screen.findByText(/does not answer/)).toBeInTheDocument();
});

it('says that a body without air has no weather', async () => {
  serve(air({ grid: null }));
  show('weather');
  expect(await screen.findByText(/No air here/)).toBeInTheDocument();
});
