import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Permission } from '@dyingstar-admin/schemas';
import { server } from '@/test/server';
import { eventKind, planOf } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { ScenarioBook } from './ScenarioBook';

const VISIT = eventKind('Visit', { plan: planOf() });
const COSTLY = eventKind('Costly', { plan: planOf({ allowed: false }) });
const ID = '0b1d0000-0000-0000-0000-0000000000e1';
const mine = { id: ID, name: 'Clampdown', steps: [{ kind: 'Visit', after: 7200 }] };
const show = (scenarios: unknown[], permissions: Permission[] = ['events.plan']) => {
  const asked: unknown[] = [];
  const saw = async (request: Request) =>
    asked.push([
      request.method,
      new URL(request.url).pathname,
      request.body && (await request.json()),
    ]);
  server.use(
    http.get('*/api/events/scenarios', () => HttpResponse.json({ scenarios })),
    http.post('*/api/events/scenarios', async ({ request }) => {
      await saw(request);
      return HttpResponse.json(mine, { status: 201 });
    }),
    http.put('*/api/events/scenarios/:id', async ({ request }) => {
      await saw(request);
      return HttpResponse.json(mine);
    }),
    http.delete('*/api/events/scenarios/:id', async ({ request }) => {
      await saw(request);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  renderNebula(<ScenarioBook kinds={[VISIT, COSTLY]} />, { permissions });
  return asked;
};
const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }));

it('writes the first one', async () => {
  const asked = show([]);
  expect(await screen.findByText(/No scenario yet/)).toBeInTheDocument();
  await click('Write a scenario');
  expect(screen.queryByRole('button', { name: 'Costly' })).not.toBeInTheDocument();
  await userEvent.type(screen.getByRole('textbox', { name: 'Name of the scenario' }), 'Visits');
  await click('Visit');
  await click('Visit');
  await click('Save');
  await expect
    .poll(() => asked)
    .toEqual([
      [
        'POST',
        '/api/events/scenarios',
        {
          name: 'Visits',
          steps: [
            { kind: 'Visit', after: 0 },
            { kind: 'Visit', after: 3600 },
          ],
        },
      ],
    ]);
  expect(await screen.findByRole('button', { name: 'Write a scenario' })).toBeInTheDocument();
});

it('changes and deletes those one may play, and only shows the others', async () => {
  const other = {
    ...mine,
    id: ID.replace('e1', 'e2'),
    name: 'Ruin',
    steps: [{ kind: 'Costly', after: 0 }],
  };
  const asked = show([mine, other]);
  expect(await screen.findByText('Ruin')).toBeInTheDocument();
  await click('Change');
  await click('Save');
  await expect.poll(() => asked).toHaveLength(1);
  expect(asked[0]).toEqual([
    'PUT',
    `/api/events/scenarios/${ID}`,
    { name: mine.name, steps: mine.steps },
  ]);
  await click('Delete');
  expect(asked).toHaveLength(1);
  await click('Yes, delete');
  await expect.poll(() => asked[1]).toEqual(['DELETE', `/api/events/scenarios/${ID}`, null]);
});

it('only shows them to who may not plan', async () => {
  show([mine], ['events.view']);
  expect(await screen.findByText('Clampdown')).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
