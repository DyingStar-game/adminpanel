import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { simulationIds as ids } from '@dyingstar-admin/testing';
import { server } from '@/test/server';
import { mark } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { WrittenMissions } from './WrittenMissions';

const VILLAGE = ids.m0002;
const mission = (n: number, credits: number) => ({
  missionId: `0b1d0000-0000-4000-8000-00000000000${n}`,
  villageId: VILLAGE,
  steps: Array.from({ length: n }, () => ({ kind: 'visit', villageId: VILLAGE })),
  issuerId: ids.ares,
  issuerType: 'politics',
  issuerName: 'ARES',
  titleEn: `Mission ${n}`,
  titleFr: `Mission ${n}`,
  credits,
  writtenAt: '2026-12-30T12:00:00Z',
  expiresAt: '2026-12-31T12:00:00Z',
  taken: false,
});

it('lists them; who tells the story takes one back', async () => {
  const gone: string[] = [];
  server.use(
    http.get('*/api/events/missions', () =>
      HttpResponse.json({ missions: [mission(1, 0), mission(2, 500)] }),
    ),
    http.delete('*/api/events/missions/:id', ({ params }) => {
      gone.push(params.id as string);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const now = Date.parse('2026-12-30T12:00:00Z') / 1000;
  const village = mark({ id: VILLAGE, name: 'M0001', kind: 'village' });
  renderNebula(<WrittenMissions villages={[village]} now={now} />, {
    permissions: ['events.plan'],
  });
  expect(
    await screen.findByRole('button', { name: /Mission 2.*by ARES.*M0001 · 2 steps/ }),
  ).toBeInTheDocument();
  const [first] = screen.getAllByRole('button', { name: 'Take it back' });
  if (!first) throw new Error('a mission to take back');
  await userEvent.click(first);
  await userEvent.click(screen.getByRole('button', { name: 'Yes, take it back' }));
  await waitFor(() => expect(gone).toEqual([mission(1, 0).missionId]));
  await userEvent.click(screen.getByRole('button', { name: 'Write a mission' }));
  expect(screen.getByRole('combobox', { name: 'Village to go to' })).toBeInTheDocument();
});
