import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Permission } from '@dyingstar-admin/schemas';
import { server } from '@/test/server';
import { body, eventful, eventKind, happening, mark } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { PlanEvent } from './PlanEvent';

const HOUR = 3600;
const plan = {
  allowed: true,
  ahead: 2 * HOUR,
  apart: 24 * HOUR,
  farthest: 720 * HOUR,
  villageHour: null,
  effect: { en: 'An officer comes.', fr: '' },
};
/** A kind of tomorrow: nothing here knows its name. */
const VISIT = eventKind('Visit', { plan });
const COSTLY = eventKind('Costly', { plan: { ...plan, allowed: false } });
const village = mark({ id: 'a', name: 'M0001' });
const show = (
  events: ReturnType<typeof happening>[] = [],
  permissions: Permission[] = ['events.plan'],
) =>
  renderNebula(
    <PlanEvent
      mark={village}
      body={body()}
      eventful={eventful({ kinds: [VISIT, COSTLY], events })}
    />,
    { permissions },
  );
const sent = (answer: () => Response) => {
  const asked: unknown[] = [];
  server.use(
    http.post('*/api/events', async ({ request }) => {
      asked.push(await request.json());
      return answer();
    }),
  );
  return asked;
};
const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }));

it('has a kind it never heard of happen, at a chosen moment, once its effect was read', async () => {
  const asked = sent(() => HttpResponse.json({}, { status: 201 }));
  show();
  await click('Have something happen');
  expect(screen.queryByRole('button', { name: 'Costly' })).not.toBeInTheDocument();
  await click('Visit');
  await click('in 8 h');
  await click('Have it happen');
  expect(screen.getByText('An officer comes. (in 8 h)')).toBeInTheDocument();
  expect(asked).toEqual([]);
  await click('Do it');
  await expect.poll(() => asked).toEqual([{ villageId: 'a', kind: 'Visit', from: 8 * HOUR }]);
  // Done: the form is folded back.
  expect(await screen.findByRole('button', { name: 'Have something happen' })).toBeInTheDocument();
});

it('leaves the soonest to the simulator, and says when it refuses', async () => {
  const asked = sent(() =>
    HttpResponse.json({ error: 'UPSTREAM_REJECTED', message: 'too close' }, { status: 409 }),
  );
  show();
  await click('Have something happen');
  await click('Visit');
  await click('Have it happen');
  await click('Do it');
  expect(await screen.findByText(/The simulator refuses/)).toBeInTheDocument();
  expect(asked).toEqual([{ villageId: 'a', kind: 'Visit' }]);
});

it('says when there is no room, and offers nothing to who may only look', async () => {
  const { unmount } = show([happening({ kind: VISIT })]);
  await click('Have something happen');
  await click('Visit');
  expect(screen.getByText(/Not here for now/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Have it happen' })).not.toBeInTheDocument();
  unmount();
  show([], ['events.view']);
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

it('calls a wall of dust where there is air', async () => {
  let asked: unknown;
  const grid = {
    columns: 1,
    rows: 1,
    windEast: [10],
    windNorth: [0],
    temperature: [0],
    dust: [0],
    rain: [0],
  };
  server.use(
    http.get('*/api/panel', () =>
      HttpResponse.json({
        environment: 'test',
        gameServerName: 'Test',
        services: ['weather', 'persistence'],
        npcStudioUrl: null,
      }),
    ),
    http.get('*/api/weather/:body', () =>
      HttpResponse.json({ at: 1000, grid, systems: [], walls: [] }),
    ),
    http.post('*/api/weather/:body/dust-walls', async ({ request }) => {
      asked = await request.json();
      return HttpResponse.json({ error: 'NOT_FOUND', message: '' }, { status: 404 });
    }),
  );
  show([], ['persistence.read', 'weather.dustWall']);
  await click('Have something happen');
  await click('Dust wall');
  await click('Have it happen');
  expect(screen.getByText(/reaches M0001 in 3 minutes/)).toBeInTheDocument();
  await click('Do it');
  expect(await screen.findByText(/nothing has changed/)).toBeInTheDocument();
  expect(asked).toEqual({ village: 'a' });
});
