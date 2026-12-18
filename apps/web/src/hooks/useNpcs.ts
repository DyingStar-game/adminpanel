import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { z } from 'zod';
import {
  zGetNpcEventsResponse,
  zGetNpcModerationResponse,
  zGetNpcResponse,
  zGetSettingsResponse,
  zListEventsResponse,
  zListGatewayTokensResponse,
  zListNpcsResponse,
} from '@dyingstar-admin/contracts/npc';
import { apiGet } from '@/lib/api';
import type { LiveKind } from '@/lib/live';
import { NPC_PAGE_SIZE } from '@/lib/npcSearch';
import { useLiveInterval } from './useLive';

/**
 * Reads of the NPCs section (ADR 0031, 0033), through `/api/npc`: the gateway's — who the NPCs
 * are, the switch, events, moderation, tokens. How they live is their client's studio. What
 * changes in game (counts, roster, an NPC, its moderation, events) is polled (ADR 0009, paused
 * with the live switch): lists every 5 s, the NPC on screen every 3 s.
 */

const PATH = '/api/npc';
const enc = encodeURIComponent;
/** Query string of the given values, empty ones left out. */
const qs = (params: Record<string, string | number | undefined>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  return search.size ? `?${search}` : '';
};

function useLive<S extends z.ZodType>(
  key: unknown[],
  path: string,
  schema: S,
  { enabled = true, kind = 'list' }: { enabled?: boolean; kind?: LiveKind } = {},
) {
  const refetchInterval = useLiveInterval(kind, enabled);
  return useQuery({
    queryKey: ['npc', ...key],
    queryFn: () => apiGet(path, schema),
    placeholderData: keepPreviousData,
    refetchInterval,
    enabled,
  });
}

/** The global switch and the counts. */
export const useNpcSettings = () => useLive(['settings'], `${PATH}/settings`, zGetSettingsResponse);

export interface RosterFilters {
  /** The gateway token whose client declared them. */
  token?: string | undefined;
  online?: 'true' | 'false' | undefined;
  q?: string | undefined;
}

/** A page of the roster: the gateway's NPCs, with their live status. */
export const useNpcRoster = (filters: RosterFilters, page: number) =>
  useLive(
    ['npcs', filters, page],
    `${PATH}/npcs${qs({ ...filters, limit: NPC_PAGE_SIZE, offset: (page - 1) * NPC_PAGE_SIZE })}`,
    zListNpcsResponse,
  );

/** One NPC as the gateway knows it, with its live status. */
export const useNpc = (id: string) =>
  useLive(['npc', id], `${PATH}/npcs/${enc(id)}`, zGetNpcResponse, { kind: 'npc' });

/** Its silence, sanctions, client connection and the last interventions (the gateway's). */
export const useNpcModeration = (id: string) =>
  useLive(
    ['npc', id, 'moderation'],
    `${PATH}/npcs/${enc(id)}/moderation`,
    zGetNpcModerationResponse,
    {
      kind: 'npc',
    },
  );

/** The gateway tokens, the NPC clients' keys. */
export const useGatewayTokens = () =>
  useLive(['tokens'], `${PATH}/gateway-tokens`, zListGatewayTokensResponse);

const EVENTS_PAGE = 50;

/**
 * Key events, newest first, by kind: an NPC's (`npcId`) or every one's with the service-wide
 * ones. `fetchNextPage` loads the older ones (`before` the last id).
 */
export function useNpcEvents(npcId: string | null, kind: string | undefined) {
  const refetchInterval = useLiveInterval('list');
  const base = npcId ? `${PATH}/npcs/${enc(npcId)}/events` : `${PATH}/events`;
  return useInfiniteQuery({
    queryKey: ['npc', 'events', npcId ?? '', kind ?? ''],
    queryFn: ({ pageParam }) =>
      apiGet(
        `${base}${qs({ kind, before: pageParam, limit: EVENTS_PAGE })}`,
        npcId ? zGetNpcEventsResponse : zListEventsResponse,
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) =>
      last.items.length === EVENTS_PAGE
        ? String(last.items[last.items.length - 1]?.id ?? '')
        : undefined,
    refetchInterval,
  });
}
