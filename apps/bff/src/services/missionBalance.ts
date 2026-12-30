import type { MissionAsServed, MissionBalance } from '@dyingstar-admin/contracts/mission';
import type { MissionClient } from '../clients/mission';
import { CATALOGUE_BATCH, CATALOGUE_CAP, creditsOf } from './missionCatalogue';

/** Completed missions opened, the newest first, to see whether everyone was paid. */
const OPENED = 50;
const AT_ONCE = 10;

/** Credits kept aside are released by the payment; without any, only the assignment knows. */
const mayBeUnpaid = (m: MissionAsServed) =>
  m.status === 'completed' && creditsOf(m) > 0 && m.escrowStatus !== 'claimed';

/** How the missions created since `days` went, and whom they still owe (`zMissionBalance`). */
export async function missionBalance(
  { catalogue, detail }: Pick<MissionClient, 'catalogue' | 'detail'>,
  days: number,
  now: Date,
): Promise<MissionBalance> {
  const since = new Date(now.getTime() - days * 86_400_000).toISOString();
  const missions: MissionAsServed[] = [];
  let complete = false;
  for (let offset = 0; offset < CATALOGUE_CAP; offset += CATALOGUE_BATCH) {
    const page = await catalogue({ limit: CATALOGUE_BATCH, offset });
    // The newest first: the first one too old ends it.
    const recent = page.missions.filter((m) => Date.parse(m.createdAt) >= Date.parse(since));
    missions.push(...recent);
    complete = recent.length < page.missions.length || offset + page.missions.length >= page.total;
    if (complete) break;
  }
  const byStatus: MissionBalance['byStatus'] = {};
  const categories = new Map<string, MissionBalance['categories'][number]>();
  for (const mission of missions) {
    const { status, category } = mission;
    byStatus[status] = (byStatus[status] ?? 0) + 1;
    const row = categories.get(category) ?? { category, total: 0, completed: 0, credits: 0 };
    row.total += 1;
    if (status === 'completed') {
      row.completed += 1;
      row.credits += creditsOf(mission);
    }
    categories.set(category, row);
  }
  const doubtful = missions.filter(mayBeUnpaid);
  const unpaid: MissionBalance['unpaid'] = [];
  for (let i = 0; i < Math.min(doubtful.length, OPENED); i += AT_ONCE) {
    const opened = await Promise.all(
      doubtful.slice(i, Math.min(i + AT_ONCE, OPENED)).map((m) => detail(m.id)),
    );
    for (const { mission, assignments, players } of opened) {
      for (const a of assignments) {
        if (a.rewardSettled || !a.rewardAmount) continue;
        if (a.status !== 'completed' && a.status !== 'partially_completed') continue;
        unpaid.push({
          missionId: mission.id,
          title: mission.title,
          playerId: a.playerId,
          holderType: a.holderType,
          name: players[a.playerId] ?? null,
          amount: a.rewardAmount,
          completedAt: a.completedAt,
        });
      }
    }
  }
  return {
    days,
    total: missions.length,
    byStatus,
    categories: [...categories.values()].sort((a, b) => b.total - a.total),
    earned: [...categories.values()].reduce((sum, c) => sum + c.credits, 0),
    unpaid,
    complete: complete && doubtful.length <= OPENED,
  };
}
