import { expect, it } from 'vitest';
import { missionIds, socialIds } from '@dyingstar-admin/testing';
import { buildApp } from '../test/harness';

const recent = (mission: ReturnType<typeof buildApp>['mission']) =>
  mission.data.missions.forEach((m, i) => {
    m.createdAt = new Date(Date.now() - i * 60_000).toISOString();
  });
const json = (body: unknown) => ({ method: 'POST', body: JSON.stringify(body) });

it('sums up the period, and finds who was not paid', async () => {
  const { request, mission } = buildApp();
  expect(await (await request('/api/mission/balance?days=1')).json()).toMatchObject({
    total: 0,
    complete: true,
  });
  recent(mission);
  const owed = mission.data.assignments.find((a) => a.missionId === missionIds.scenario);
  if (owed) owed.rewardSettled = false;
  const balance = async () => (await request('/api/mission/balance')).json();
  expect(await balance()).toMatchObject({
    days: 7,
    total: 6,
    byStatus: { completed: 1 },
    earned: 250,
    unpaid: [{ missionId: missionIds.scenario, playerId: socialIds.reporter, amount: 250 }],
  });
  const settle = await request(
    `/api/mission/missions/${missionIds.scenario}/settle`,
    json({ playerId: socialIds.reporter }),
  );
  expect(await settle.json()).toEqual({ settled: true });
  expect(await balance()).toMatchObject({ unpaid: [] });
});
