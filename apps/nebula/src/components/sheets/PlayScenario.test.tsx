import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { server } from '@/test/server';
import { eventful, eventKind, happening, mark, planOf } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { PlayScenario } from './PlayScenario';

const HOUR = 3600;
const VISIT = eventKind('Visit', {
  plan: planOf({ apart: HOUR, effect: { en: 'An officer comes.', fr: '' } }),
});
const COSTLY = eventKind('Costly', { plan: planOf({ allowed: false }) });
const ID = '0b1d0000-0000-0000-0000-0000000000e1';
const show = (events: ReturnType<typeof happening>[] = []) => {
  const asked: unknown[] = [];
  server.use(
    http.get('*/api/events/scenarios', () =>
      HttpResponse.json({
        scenarios: [
          {
            id: ID,
            name: 'Clampdown',
            steps: [
              { kind: 'Visit', after: 0 },
              { kind: 'Visit', after: 2 * HOUR },
            ],
          },
          { id: ID.replace('e1', 'e2'), name: 'Ruin', steps: [{ kind: 'Costly', after: 0 }] },
        ],
      }),
    ),
    http.post('*/api/events/runs', async ({ request }) => {
      asked.push(await request.json());
      return HttpResponse.json([], { status: 201 });
    }),
  );
  renderNebula(
    <PlayScenario
      mark={mark({ id: 'a', name: 'M0001' })}
      eventful={eventful({ kinds: [VISIT, COSTLY], events })}
    />,
  );
  return asked;
};
const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }));

it('shows when each step comes and what it does before the click that plays it', async () => {
  const asked = show();
  await click('Play a scenario');
  // Only those one may play.
  expect(screen.queryByRole('button', { name: 'Ruin' })).not.toBeInTheDocument();
  await click('Clampdown');
  expect(screen.getAllByRole('listitem').map((step) => step.textContent)).toEqual([
    'Visitat onceAn officer comes.',
    'Visitin 2 h',
  ]);
  await click('Play it here');
  expect(screen.getByText(/All of this will happen in M0001/)).toBeInTheDocument();
  expect(asked).toEqual([]);
  await click('Do it');
  await expect
    .poll(() => asked)
    .toEqual([
      {
        villageId: 'a',
        name: 'Clampdown',
        events: [{ kind: 'Visit' }, { kind: 'Visit', from: 2 * HOUR }],
      },
    ]);
  expect(await screen.findByRole('button', { name: 'Play a scenario' })).toBeInTheDocument();
});

it('says which steps move', async () => {
  show([happening({ kind: VISIT, from: 0, to: 4 * HOUR })]);
  await click('Play a scenario');
  await click('Clampdown');
  // The second waits for the first, which lasts as long.
  expect(screen.getAllByText(/Later than written/)).toHaveLength(2);
  expect(screen.getByRole('button', { name: 'Play it here' })).toBeInTheDocument();
});

it('plays nothing when a step has no room at all', async () => {
  show([happening({ kind: VISIT })]);
  await click('Play a scenario');
  await click('Clampdown');
  expect(screen.getAllByText('no room')).toHaveLength(2);
  expect(screen.queryByRole('button', { name: 'Play it here' })).not.toBeInTheDocument();
});
