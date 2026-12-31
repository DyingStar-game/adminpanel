import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { zMarketState, zMarketTrade } from '@dyingstar-admin/contracts/market';
import { zMissionBalance } from '@dyingstar-admin/contracts/mission';
import {
  zCreateOrderAdminResponse,
  zGetLocalPricesResponse,
  zPreviewOrderResponse,
  type PanelOrder,
} from '@dyingstar-admin/contracts/universesimulator';
import { z } from 'zod';
import { apiGet, apiSend } from '@/lib/api';

const EVERY_MINUTE = 60_000;

/** What everything costs everywhere. */
export const useVillagePrices = (enabled = true) =>
  useQuery({
    queryKey: ['simulation', 'village-prices'],
    queryFn: () => apiGet('/api/simulation/local-prices', zGetLocalPricesResponse),
    refetchInterval: EVERY_MINUTE,
    enabled,
  });

/** The way a delivery would go and what it would pay, read again as the wish changes. */
export const useOrderPreview = (order: PanelOrder | null) =>
  useQuery({
    queryKey: ['simulation', 'order-preview', order],
    queryFn: () =>
      apiSend('POST', '/api/simulation/orders/preview', {
        body: order,
        schema: zPreviewOrderResponse,
      }),
    enabled: !!order,
    retry: false,
  });

export function useSendOrder() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (order: PanelOrder) =>
      apiSend('POST', '/api/simulation/orders', {
        body: order,
        schema: zCreateOrderAdminResponse,
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['simulation'] }),
  });
}

/** How the missions of the last days went, and whom they still owe. */
export const useMissionBalance = (days: number) =>
  useQuery({
    queryKey: ['mission', 'balance', days],
    queryFn: () => apiGet(`/api/mission/balance?days=${days}`, zMissionBalance),
    placeholderData: keepPreviousData,
    staleTime: EVERY_MINUTE,
  });

const Settled = z.object({ settled: z.boolean() });

/** Tries again to pay a reward; the money already given is not given twice. */
export function useSettleMission() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ missionId, playerId }: { missionId: string; playerId: string }) =>
      apiSend('POST', `/api/mission/missions/${missionId}/settle`, {
        body: { playerId },
        schema: Settled,
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['mission'] }),
  });
}

export const useMarket = () =>
  useQuery({
    queryKey: ['market'],
    queryFn: () => apiGet('/api/market', zMarketState),
    refetchInterval: EVERY_MINUTE,
  });

/** Moves what a trade did not: the goods, then the money. */
export function useSettleTrade() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiSend('POST', `/api/market/trades/${id}/settle`, { schema: zMarketTrade }),
    onSettled: () => client.invalidateQueries({ queryKey: ['market'] }),
  });
}
