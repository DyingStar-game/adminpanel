import { expect, it } from 'vitest';
import type { JournalPage } from '@dyingstar-admin/schemas';
import { socialIds } from '@dyingstar-admin/testing';
import { buildApp } from '../test/harness';

it('keeps what was done, to whom and why, not what was only read or checked', async () => {
  const { app } = buildApp();
  const send = (method: string, path: string, body: unknown) =>
    app.request(path, {
      method,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  await app.request('/api/social/reports');
  await send('POST', '/api/items/exists', { uuids: [] });
  await send('PATCH', '/api/social/reports/1', { status: 'reviewing', note: 'Mine' });
  await send('POST', `/api/social/players/${socialIds.griefer}/reputation`, {
    delta: -5,
    reason: 'Rude',
  });
  const page = (await (await app.request('/api/journal')).json()) as JournalPage;
  expect(page.entries).toMatchObject([
    {
      section: 'social',
      action: 'POST /players/:playerId/reputation',
      target: socialIds.griefer,
      reason: 'Rude',
    },
    { action: 'PATCH /reports/:id', target: '1', reason: 'Mine', status: 200 },
  ]);
  expect((await app.request('/api/journal?section=nope')).status).toBe(400);
});
