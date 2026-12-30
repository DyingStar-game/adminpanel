import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { server } from '@/test/server';
import { eventful, eventKind, mark, planOf } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { PlayWidely } from './PlayWidely';

it('plays it in each village, and says where there was no room', async () => {
  const played: unknown[] = [];
  server.use(
    http.post('*/api/events/runs', async ({ request }) => {
      const run = (await request.json()) as { villageId: string };
      played.push(run.villageId);
      return run.villageId === 'b'
        ? HttpResponse.json({ error: 'EVENT_TOO_CLOSE', message: 'No' }, { status: 409 })
        : HttpResponse.json([], { status: 201 });
    }),
  );
  const villages = ['a', 'b', 'c'].map((id) =>
    mark({ id, name: id.toUpperCase(), kind: 'village' }),
  );
  renderNebula(
    <PlayWidely
      scenario={{ id: 's', name: 'Clampdown', steps: [{ kind: 'Visit', after: 7200 }] }}
      villages={villages}
      eventful={eventful({ kinds: [eventKind('Visit', { plan: planOf() })] })}
      onClose={() => {}}
    />,
  );
  await userEvent.click(await screen.findByRole('button', { name: 'Take these 3' }));
  await userEvent.click(screen.getByRole('button', { name: 'Start in 3 villages' }));
  await userEvent.click(screen.getByRole('button', { name: 'Do it' }));
  expect(await screen.findByText('Started in 2 villages.')).toBeInTheDocument();
  expect(screen.getByText('No room in: B.')).toBeInTheDocument();
  expect(played.sort()).toEqual(['a', 'b', 'c']);
});
