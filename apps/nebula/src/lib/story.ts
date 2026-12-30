import type { z } from 'zod';
import type { zGetPlayerRecordResponse } from '@dyingstar-admin/contracts/social';
import { activityFamily, type KnownActivity } from '@/lib/socialActivity';

export type PlayerRecord = z.infer<typeof zGetPlayerRecordResponse>;
type Of<K extends 'sanctions' | 'reports' | 'reputationEvents' | 'activity'> =
  PlayerRecord[K][number];

/** One moment of a player's life, whichever register keeps it. */
export type Episode = { id: string; at: string } & (
  | { kind: 'sanction'; of: Of<'sanctions'> }
  | { kind: 'report'; of: Of<'reports'> }
  | { kind: 'reputation'; of: Of<'reputationEvents'> }
  | { kind: 'activity'; of: Of<'activity'>; known: KnownActivity | null }
);

/** What the other registers tell better than the activity does. */
const TOLD_ELSEWHERE = new Set(['sanction', 'reputation']);
const isTold = (type: string) =>
  TOLD_ELSEWHERE.has(activityFamily(type) ?? '') ||
  (activityFamily(type) === 'report' && type !== 'report_filed');

/** Everything kept of a player as one story, the newest first. */
export function storyOf({ sanctions, reports, reputationEvents, activity }: PlayerRecord) {
  const episodes: Episode[] = [
    ...sanctions.map((of) => ({
      kind: 'sanction' as const,
      id: `s${of.id}`,
      at: of.createdAt,
      of,
    })),
    ...reports.map((of) => ({ kind: 'report' as const, id: `r${of.id}`, at: of.createdAt, of })),
    ...reputationEvents.map((of) => ({
      kind: 'reputation' as const,
      id: `p${of.id}`,
      at: of.createdAt,
      of,
    })),
    ...activity
      .filter((of) => !isTold(of.type))
      .map((of) => ({
        kind: 'activity' as const,
        id: `a${of.id}`,
        at: of.createdAt,
        of,
        known: activityFamily(of.type) ? (of.type as KnownActivity) : null,
      })),
  ];
  return episodes.sort((a, b) => b.at.localeCompare(a.at));
}
