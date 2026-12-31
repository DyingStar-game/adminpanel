import { useInfiniteQuery } from '@tanstack/react-query';
import { JournalPageSchema, type JournalSection } from '@dyingstar-admin/schemas';
import { apiGet } from '@/lib/api';

export interface JournalFilter {
  section?: JournalSection | undefined;
  /** Only what was done to this thing. */
  target?: string | undefined;
}

/** What the staff changed, the newest first, a page at a time. */
export const useJournal = ({ section, target }: JournalFilter = {}) =>
  useInfiniteQuery({
    queryKey: ['journal', section, target],
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams();
      if (section) query.set('section', section);
      if (target) query.set('target', target);
      if (pageParam) query.set('before', pageParam);
      return apiGet(`/api/journal?${query}`, JournalPageSchema);
    },
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next,
    staleTime: 0,
  });
