import { http, HttpResponse } from 'msw';
import type { JournalEntry, TeamLive } from '@dyingstar-admin/schemas';
import { server } from '@/test/server';
import { seen, useTeam } from '~/stores/team';

export const ADA = {
  user: 'ada',
  name: 'Ada Lovelace',
  look: {
    bodyId: 'planet',
    subject: 'npcs',
    lat: 1,
    lon: 2,
    metresPerPixel: 3,
    selection: { kind: 'village', id: 'v1' },
  },
};

export const change = (over: Partial<JournalEntry> = {}): JournalEntry => ({
  id: '8',
  at: '2026-12-30T12:00:00.000Z',
  section: 'simulation',
  user: 'ada',
  action: 'PUT /village-policies',
  target: 'v1',
  name: null,
  reason: null,
  status: 200,
  count: 1,
  ...over,
});

/** Answers who is there and what they did; keeps what was asked. */
export function useTeamOf(answer: Partial<TeamLive> = {}) {
  seen.last = seen.opened = null;
  useTeam.setState({ discreet: false, following: null });
  const asked: unknown[] = [];
  const now: TeamLive = { people: [ADA], news: [], last: '7', ...answer };
  server.use(
    http.post('*/api/team/live', async ({ request }) => {
      asked.push(await request.json());
      return HttpResponse.json(now);
    }),
  );
  return { asked, now };
}
