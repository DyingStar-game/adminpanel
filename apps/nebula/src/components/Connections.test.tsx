import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useInProcessBff } from '@/test/bff';
import { server } from '@/test/server';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { GameServers, Services } from './Connections';

it('tells which services are behind or silent', async () => {
  useInProcessBff();
  renderNebula(<Services />);
  server.use(
    http.get('*/api/diagnostics', () =>
      HttpResponse.json({
        services: [
          { name: 'universesimulator', state: 'ok', missing: ['/api/admin/game-map'] },
          { name: 'social', state: 'unreachable', missing: [] },
        ],
      }),
    ),
  );
  expect(await screen.findByText('behind: 1 routes missing')).toBeInTheDocument();
  expect(screen.getByText('does not answer')).toBeInTheDocument();
});

it('lists the game servers, and draws their zones when asked', async () => {
  useInProcessBff();
  renderNebula(<GameServers />, { permissions: ['simulation.view'] });
  server.use(
    http.get('*/api/simulation/game-map', () =>
      HttpResponse.json({
        servers: [{ name: 'server1', players: 3, zones: [{ planet: null, bounds: null }] }],
        caves: [],
      }),
    ),
  );
  expect(await screen.findByText('server1: 3 players, 1 zones')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('switch'));
  expect(useView.getState().splitShown).toBe(true);
});
