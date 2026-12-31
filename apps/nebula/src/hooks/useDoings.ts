import { useInfiniteQuery } from '@tanstack/react-query';
import { zListDoingsResponse, type DoingKind } from '@dyingstar-admin/contracts/universesimulator';
import { apiGet } from '@/lib/api';

export interface DoingsFilter {
  player?: string | undefined;
  village?: string | undefined;
  kind?: DoingKind | undefined;
}

const PAGE = 30;

/** What players sold, delivered, damaged and repaired, the latest first, a page at a time. */
export const useDoings = (filter: DoingsFilter, limit = PAGE) =>
  useInfiniteQuery({
    queryKey: ['simulation', 'doings', filter, limit],
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams({ limit: String(limit) });
      for (const [name, value] of Object.entries({ ...filter, before: pageParam })) {
        if (value) query.set(name, value);
      }
      return apiGet(`/api/simulation/doings?${query}`, zListDoingsResponse);
    },
    initialPageParam: null as string | null,
    getNextPageParam: (page) =>
      page.items.length < limit ? null : (page.items.at(-1)?.at ?? null),
    staleTime: 0,
  });
