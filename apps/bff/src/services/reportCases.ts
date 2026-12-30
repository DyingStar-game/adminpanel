import {
  REPORTS_AT_ONCE,
  type EscalationLevel,
  type ReportCase,
  type ReportCases,
  type ReportStatus,
  type ReportView,
} from '@dyingstar-admin/contracts/social';
import type { SocialClient } from '../clients/social';

const OPEN: ReportStatus[] = ['open', 'reviewing'];
/** What `social` gives at most in a page, and how many pages of each status are read. */
const PAGE = 100;
const PAGES = 5;
const CASES = 50;
const LEVELS: EscalationLevel[] = ['moderator', 'admin', 'supervisor'];

/** Reports by who they are about, the most reported first, then the one waiting for longest. */
export function toCases(reports: readonly ReportView[]): ReportCase[] {
  const byTarget = new Map<string, ReportView[]>();
  for (const report of reports) {
    const id = report.targetPlayerId ?? report.targetCorporationId;
    if (id) byTarget.set(id, [...(byTarget.get(id) ?? []), report]);
  }
  const oldest = ({ reports: of }: ReportCase) => of.at(-1)?.createdAt ?? '';
  return [...byTarget]
    .map(([id, of]) => {
      const newest = of.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
      const top = Math.max(...of.map((r) => LEVELS.indexOf(r.escalation)));
      return {
        id,
        targetType: newest[0]?.targetType ?? 'player',
        name: newest[0]?.targetName ?? null,
        count: of.length,
        escalation: LEVELS[top] ?? 'moderator',
        reports: newest,
      } satisfies ReportCase;
    })
    .sort((a, b) => b.count - a.count || oldest(a).localeCompare(oldest(b)));
}

/** The open reports, in a bounded number of reads whatever their number: the newest first. */
export async function readCases(
  social: SocialClient,
  token: string | undefined,
): Promise<ReportCases> {
  const read = async (status: ReportStatus) => {
    const page = (n: number) => social.reports(token, { status, limit: PAGE, offset: n * PAGE });
    const first = await page(0);
    const more = Math.min(PAGES, Math.ceil(first.total / PAGE)) - 1;
    const rest = await Promise.all(
      Array.from({ length: Math.max(0, more) }, (_, i) => page(i + 1)),
    );
    return { total: first.total, items: [first, ...rest].flatMap((p) => p.items) };
  };
  const statuses = await Promise.all(OPEN.map(read));
  const total = statuses.reduce((sum, s) => sum + s.total, 0);
  // One that moved between two reads is told once.
  const reports = [...new Map(statuses.flatMap((s) => s.items).map((r) => [r.id, r])).values()];
  const cases = toCases(reports);
  return {
    cases: cases
      .slice(0, CASES)
      .map((c) => ({ ...c, reports: c.reports.slice(0, REPORTS_AT_ONCE) })),
    total,
    complete: reports.length >= total && cases.length <= CASES,
  };
}
