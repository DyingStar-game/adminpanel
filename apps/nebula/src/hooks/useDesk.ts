import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  zReportCases,
  zReportsActionResult,
  type ReportsAction,
} from '@dyingstar-admin/contracts/social';
import type { DiscoveryRow } from '@dyingstar-admin/schemas';
import { useDiscoveries } from '@/hooks/useDiscoveries';
import { apiGet, apiSend } from '@/lib/api';
import type { Body } from '~/lib/bodies';
import { useView } from '~/stores/view';

const FRESH_MS = 60_000;

/** The open reports, by who they are about. Under `social`: any moderation has it read again. */
export const useReportCases = (enabled = true) =>
  useQuery({
    queryKey: ['social', 'report-cases'],
    queryFn: () => apiGet('/api/social/report-cases', zReportCases),
    enabled,
    refetchInterval: FRESH_MS,
  });

/** The same action on several reports; tells which were refused. */
export function useReportsAction() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: ReportsAction) =>
      apiSend('POST', '/api/social/reports/actions', { body, schema: zReportsActionResult }),
    onSettled: () => client.invalidateQueries({ queryKey: ['social'] }),
  });
}

/** The names waiting for a decision, the oldest first. */
export const usePendingNames = () => useDiscoveries({ status: 'pending', page: 1 });

/** Opens a proposed name with its place under the eyes, on whichever body it is. */
export function useOpenName(bodies: readonly Body[]) {
  const { enterBody, goTo } = useView.getState();
  return ({ uuid, object_data: d }: DiscoveryRow) => {
    const body = bodies.find((b) => b.model === d.planet_name);
    if (body && useView.getState().bodyId !== body.id) enterBody(body.id);
    goTo({ kind: 'placeName', id: uuid }, 'objects', d.place_uuid || d.parent_id || uuid);
  };
}
