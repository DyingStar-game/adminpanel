import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { zOutstandingTaxPage } from '@dyingstar-admin/contracts/economie';
import { apiGet } from '@/lib/api';

/** Who still owes taxes, everywhere or to one power, the largest first. */
export const useOutstandingTaxes = (
  power: string | undefined,
  { page, size }: { page: number; size: number },
) =>
  useQuery({
    queryKey: ['economie', 'taxes', power ?? null, page, size],
    queryFn: () => {
      const query = new URLSearchParams({
        limit: String(size),
        offset: String((page - 1) * size),
        ...(power ? { entityId: power } : {}),
      });
      return apiGet(`/api/economie/taxes/outstanding?${query}`, zOutstandingTaxPage);
    },
    placeholderData: keepPreviousData,
  });
