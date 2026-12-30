import { describe, expect, it } from 'vitest';
import type { ReportStatus, ReportView } from '@dyingstar-admin/contracts/social';
import { createSocialDataset } from '@dyingstar-admin/testing';
import type { SocialClient } from '../clients/social';
import { readCases, toCases } from './reportCases';

const model = createSocialDataset().reports[0] as ReportView;
const report = (
  id: number,
  targetPlayerId: string,
  over: Partial<ReportView> = {},
): ReportView => ({
  ...model,
  id,
  targetPlayerId,
  targetName: targetPlayerId,
  createdAt: new Date(id * 1000).toISOString(),
  ...over,
});

describe('reports by who they are about', () => {
  it('puts the most reported first, then the one waiting for longest', () => {
    const corporation = {
      targetPlayerId: null,
      targetCorporationId: 'corp',
      targetType: 'corporation',
    } as const;
    const cases = toCases([
      report(9, 'late'),
      report(2, 'often'),
      report(8, 'often', { escalation: 'admin' }),
      report(1, '', corporation),
    ]);
    expect(cases.map((c) => [c.id, c.count, c.escalation, c.reports.map((r) => r.id)])).toEqual([
      ['often', 2, 'admin', [8, 2]],
      ['corp', 1, 'moderator', [1]],
      ['late', 1, 'moderator', [9]],
    ]);
  });

  it('reads and sends a bounded part of ten thousand, and says so', async () => {
    const all = Array.from({ length: 10_000 }, (_, i) => report(i + 1, `p${i % 700}`));
    let reads = 0;
    const reports = (
      _: string | undefined,
      {
        status,
        limit = 20,
        offset = 0,
      }: { status?: ReportStatus; limit?: number; offset?: number },
    ) => {
      reads++;
      const items = status === 'open' ? all.slice(offset, offset + limit) : [];
      return Promise.resolve({ items, total: status === 'open' ? all.length : 0, limit, offset });
    };
    const result = await readCases({ reports } as unknown as SocialClient, undefined);
    expect(reads).toBe(6);
    expect(result).toMatchObject({ total: 10_000, complete: false });
    expect(result.cases).toHaveLength(50);
  });
});
