import { z } from 'zod';
import { zEscalationLevel, zReportTargetType, zReportView } from './generated/zod.gen';

/**
 * Open reports by who they are about (ADR 0035 › "To handle"): made by the panel's BFF, since
 * `social` lists them one by one.
 */
export const zReportCase = z.object({
  /** The player or the corporation reported. */
  id: z.string(),
  targetType: zReportTargetType,
  name: z.string().nullable(),
  /** All of its reports; `reports` has the newest. */
  count: z.int(),
  escalation: zEscalationLevel,
  reports: z.array(zReportView),
});
export type ReportCase = z.infer<typeof zReportCase>;

export const zReportCases = z.object({
  /** The most reported first. */
  cases: z.array(zReportCase),
  /** Open reports, those left out included. */
  total: z.int(),
  /** False when there were too many to read, or to send. */
  complete: z.boolean(),
});
export type ReportCases = z.infer<typeof zReportCases>;

export const REPORTS_AT_ONCE = 50;

/** The same action on several reports. */
export const zReportsAction = z.object({
  ids: z.array(z.int().gte(1)).min(1).max(REPORTS_AT_ONCE),
  action: z.enum(['reviewing', 'resolved', 'dismissed', 'escalate']),
  note: z.string().trim().max(1000).optional(),
});
export type ReportsAction = z.infer<typeof zReportsAction>;

/** Each report is on its own: one that is refused does not hold the others. */
export const zReportsActionResult = z.object({
  done: z.array(z.int()),
  failed: z.array(z.object({ id: z.int(), message: z.string() })),
});
export type ReportsActionResult = z.infer<typeof zReportsActionResult>;
