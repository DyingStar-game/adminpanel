import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  zListPoliticalEntitiesResponse,
  zPoliticalEntityType,
} from '@dyingstar-admin/contracts/social';
import {
  zGetApiAdminJurisdictionsResponse,
  zGetApiAdminPowersResponse,
} from '@dyingstar-admin/contracts/law';
import { apiGet } from '@/lib/api';
import type { Network } from '~/lib/marks';
import { Hierarchy, type Power } from '~/lib/powers';
import { useAccess } from './useAccess';

const PAGE = 100;
/** Borders move rarely; an action of the panel refreshes them at once (`social` key). */
const STALE_MS = 60_000;

/** Every entity of `social`, whatever its level: the first page says how many others to read. */
async function readEntities(): Promise<Power[]> {
  const read = (offset: number) =>
    apiGet(`/api/social/politics?limit=${PAGE}&offset=${offset}`, zListPoliticalEntitiesResponse);
  const first = await read(0);
  const rest = await Promise.all(
    Array.from({ length: Math.ceil(first.total / PAGE) - 1 }, (_, i) => read((i + 1) * PAGE)),
  );
  return [first, ...rest].flatMap((page) =>
    page.items.map(({ id, name, type, parentId }) => ({ id, name, level: type, parentId })),
  );
}

/** Those `law` knows, for who may not read `social` (a narrator). */
async function readPowers(): Promise<Power[]> {
  const { items } = await apiGet('/api/law/powers', zGetApiAdminPowersResponse);
  return items.flatMap(({ id, name, level, parentId }) => {
    const known = zPoliticalEntityType.safeParse(level);
    return known.success ? [{ id, name, level: known.data, parentId }] : [];
  });
}

/** Who governs what, from whichever service this account may read. */
export function usePolitics(network: Network | undefined) {
  const access = useAccess();
  const social = access({ service: 'social', permission: 'social.moderate' });
  const law = access({ service: 'law', permission: 'law.write' });
  const entities = useQuery({
    queryKey: ['social', 'politics', 'every'],
    queryFn: readEntities,
    enabled: social,
    staleTime: STALE_MS,
  });
  const powers = useQuery({
    queryKey: ['law', 'powers', 'nebula'],
    queryFn: readPowers,
    enabled: law && !social,
    staleTime: STALE_MS,
  });
  const jurisdictions = useQuery({
    queryKey: ['law', 'jurisdictions'],
    queryFn: () => apiGet('/api/law/jurisdictions', zGetApiAdminJurisdictionsResponse),
    enabled: law,
    staleTime: STALE_MS,
  });
  const known = social ? entities.data : powers.data;
  const hierarchy = useMemo(() => new Hierarchy(known ?? []), [known]);
  const communes = useMemo(
    () =>
      new Map([
        ...(jurisdictions.data?.items ?? []).map(
          (j) => [j.placeId, j.localId ?? j.authorityId] as const,
        ),
        ...(network?.villages ?? []).flatMap((v) =>
          v.politicalEntityId ? [[v.id, v.politicalEntityId] as const] : [],
        ),
      ]),
    [jurisdictions.data, network],
  );
  return { hierarchy, communes };
}
