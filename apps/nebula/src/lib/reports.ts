import type { ReportCase, ReportView } from '@dyingstar-admin/contracts/social';
import {
  REPORT_LEVEL_PERMISSION,
  reportActions,
  type Permission,
  type ReportAction,
} from '@dyingstar-admin/schemas';
import { nextEscalation } from '@/lib/reports';

export const ACTIONS = ['reviewing', 'resolved', 'dismissed', 'escalate'] as const;

/** Whether a report is at the level of the person. */
export const isMine = (report: ReportView, can: (permission: Permission) => boolean) =>
  can(REPORT_LEVEL_PERMISSION[report.escalation]);

/** What may be done with some reports, each action with those it applies to. */
export function actionsOn(
  reports: readonly ReportView[],
  can: (permission: Permission) => boolean,
): { action: ReportAction; ids: number[] }[] {
  const allows = (report: ReportView, action: ReportAction) =>
    isMine(report, can) &&
    reportActions(report.status).includes(action) &&
    (action !== 'escalate' || nextEscalation(report.escalation) !== null);
  return ACTIONS.map((action) => ({
    action,
    ids: reports.filter((r) => allows(r, action)).map((r) => r.id),
  })).filter(({ ids }) => ids.length > 0);
}

/** Why someone is reported, the most frequent reason first. */
export function reasonsOf({
  reports,
}: ReportCase): { reason: ReportView['reason']; count: number }[] {
  const counts = new Map<ReportView['reason'], number>();
  for (const { reason } of reports) counts.set(reason, (counts.get(reason) ?? 0) + 1);
  return [...counts]
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count);
}
