import { expect, it } from 'vitest';
import type { ReportView } from '@dyingstar-admin/contracts/social';
import { createSocialDataset } from '@dyingstar-admin/testing';
import { actionsOn, reasonsOf } from './reports';

const model = createSocialDataset().reports[0] as ReportView;
const report = (id: number, over: Partial<ReportView> = {}): ReportView => ({
  ...model,
  id,
  ...over,
});

it('gives each action the reports it applies to, at one’s own level', () => {
  const moderator = (permission: string) => permission === 'social.moderate';
  expect(
    actionsOn(
      [report(1), report(2, { status: 'reviewing' }), report(3, { escalation: 'admin' })],
      moderator,
    ),
  ).toEqual([
    { action: 'reviewing', ids: [1] },
    { action: 'resolved', ids: [2] },
    { action: 'dismissed', ids: [2] },
    { action: 'escalate', ids: [2] },
  ]);
});

it('passes nothing above the last level', () => {
  const top = report(1, { status: 'reviewing', escalation: 'supervisor' });
  expect(actionsOn([top], () => true).map((a) => a.action)).toEqual(['resolved', 'dismissed']);
});

it('counts the reasons, the most frequent first', () => {
  const reports = [report(1, { reason: 'scam' }), report(2), report(3)];
  const of = {
    id: 'a',
    targetType: 'player',
    name: 'Bob',
    count: 3,
    escalation: 'moderator',
    reports,
  } as const;
  expect(reasonsOf({ ...of, reports })).toEqual([
    { reason: 'griefing', count: 2 },
    { reason: 'scam', count: 1 },
  ]);
});
