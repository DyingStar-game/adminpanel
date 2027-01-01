import { expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from '../test/harness';
import { diagnose } from './diagnostics';

it('tells what is not set, does not answer, or lacks a route', async () => {
  mswServer.use(
    http.all('http://gone.test/*', () => HttpResponse.error()),
    http.get('http://sim.test/api/admin/game-map', () => new HttpResponse(null, { status: 404 })),
    // Its own "not found", and a route asked with the wrong method: both are there.
    http.get('http://sim.test/api/admin/machines', () =>
      HttpResponse.json({ code: 'NOT_FOUND' }, { status: 404 }),
    ),
    http.all('http://sim.test/*', () => new HttpResponse(null, { status: 405 })),
  );
  const { services } = await diagnose(
    { universesimulator: 'http://sim.test/', social: 'http://gone.test', law: undefined },
    'token',
    1000,
  );
  expect(services).toEqual([
    { name: 'universesimulator', state: 'ok', missing: ['/api/admin/game-map'] },
    { name: 'social', state: 'unreachable', missing: [] },
    { name: 'law', state: 'unset', missing: [] },
  ]);
});
