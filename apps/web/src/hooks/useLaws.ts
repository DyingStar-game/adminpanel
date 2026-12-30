import {
  keepPreviousData,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  zGetApiAdminCatalogueResponse,
  zGetApiAdminJurisdictionsResponse,
  zGetApiAdminLawsByIdResponse,
  zGetApiAdminLawsFindingsResponse,
  zGetApiAdminLawsResponse,
  zGetApiAdminOffencesResponse,
  zGetApiAdminAuthorizationsResponse,
  zGetApiAdminPowersResponse,
  zGetApiAdminZonesResponse,
  zLaw,
  zPostApiAdminLawsPreviewResponse,
  zPostApiAdminLawsReviewResponse,
  zZone,
  type Law,
  type LawAmendment,
  type LawDraft,
  type PatchApiAdminZonesByIdData,
  type PostApiAdminAuthorizationsData,
  type PostApiAdminZonesData,
} from '@dyingstar-admin/contracts/law';
import { useDebounce } from 'use-debounce';
import { apiGet, apiSend } from '@/lib/api';
import { LAWS_PAGE_SIZE, lawState, type ReviewableLaw, type TryableRules } from '@/lib/laws';

const lawPath = (id: string) => `/api/law/laws/${encodeURIComponent(id)}`;

const query = (page: number, filters: Record<string, string | undefined>) => {
  const params = new URLSearchParams({
    limit: String(LAWS_PAGE_SIZE),
    offset: String((page - 1) * LAWS_PAGE_SIZE),
  });
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  return params;
};

/** What a law can be made of: the form and the texts are drawn from it (ADR 0034). */
export const useLawCatalogue = () =>
  useQuery({
    queryKey: ['law', 'catalogue'],
    queryFn: () => apiGet('/api/law/catalogue', zGetApiAdminCatalogueResponse),
    staleTime: Infinity,
  });

/** The governed places and their powers. */
export const useJurisdictions = () =>
  useQuery({
    queryKey: ['law', 'jurisdictions'],
    queryFn: () => apiGet('/api/law/jurisdictions', zGetApiAdminJurisdictionsResponse),
    staleTime: 60_000,
  });

/** The powers of every level, and how many places their laws reach. */
export const usePowers = () =>
  useQuery({
    queryKey: ['law', 'powers'],
    queryFn: () => apiGet('/api/law/powers', zGetApiAdminPowersResponse),
    staleTime: 60_000,
  });

/** The zones laws can name, and the places they can be drawn in. */
export const useZones = (enabled = true) =>
  useQuery({
    enabled,
    queryKey: ['law', 'zones'],
    queryFn: () => apiGet('/api/law/zones', zGetApiAdminZonesResponse),
    staleTime: 60_000,
  });

/** What does not hold together among the laws that stand. */
export const useLawFindings = () =>
  useQuery({
    queryKey: ['law', 'findings'],
    queryFn: () => apiGet('/api/law/laws/findings', zGetApiAdminLawsFindingsResponse),
  });

/** How long (ms) a law must stay as it is to be reviewed: not at every key. */
const REVIEW_AFTER_MS = 400;

const reviewQuery = (written: string | null) => ({
  enabled: written !== null,
  queryKey: ['law', 'review', written],
  queryFn: () =>
    apiSend('POST', '/api/law/laws/review', {
      body: JSON.parse(written ?? '{}') as ReviewableLaw,
      schema: zPostApiAdminLawsReviewResponse,
    }),
});

/** What does not hold together in the law being written, alone and beside the others. */
export function useLawReview(law: ReviewableLaw | null) {
  const written = law && JSON.stringify(law);
  const [settled] = useDebounce(written, REVIEW_AFTER_MS);
  return useQuery({ ...reviewQuery(settled), placeholderData: keepPreviousData });
}

/** The same for each law of a file; null: not to be reviewed. */
export const useLawReviews = (laws: (ReviewableLaw | null)[]) =>
  useQueries({ queries: laws.map((law) => reviewQuery(law && JSON.stringify(law))) });

export const useLaws = (authorityId: string | undefined, page: number) =>
  useQuery({
    queryKey: ['law', 'laws', authorityId, page],
    queryFn: () =>
      apiGet(`/api/law/laws?${query(page, { authorityId })}`, zGetApiAdminLawsResponse),
    placeholderData: keepPreviousData,
  });

/** One version of a law, and what the law has done over all of them. */
export const useLaw = (id: string | undefined) =>
  useQuery({
    enabled: id !== undefined,
    queryKey: ['law', 'laws', 'detail', id],
    queryFn: () => apiGet(lawPath(id ?? ''), zGetApiAdminLawsByIdResponse),
  });

/** Every version of a law, its last hundred at most. */
export const useLawVersions = (lineId: string) =>
  useQuery({
    queryKey: ['law', 'laws', 'line', lineId],
    queryFn: () =>
      apiGet(
        `/api/law/laws?${new URLSearchParams({ lineId, limit: '100' })}`,
        zGetApiAdminLawsResponse,
      ),
  });

export interface OffenceFilter {
  authorityId?: string | undefined;
  lineId?: string | undefined;
  playerId?: string | undefined;
  status?: string | undefined;
}
export const useOffences = (filter: OffenceFilter, page: number) =>
  useQuery({
    queryKey: ['law', 'offences', filter, page],
    queryFn: () =>
      apiGet(`/api/law/offences?${query(page, { ...filter })}`, zGetApiAdminOffencesResponse),
    placeholderData: keepPreviousData,
  });

export const useAuthorizations = (authorityId: string | undefined, page: number) =>
  useQuery({
    queryKey: ['law', 'authorizations', authorityId, page],
    queryFn: () =>
      apiGet(
        `/api/law/authorizations?${query(page, { authorityId })}`,
        zGetApiAdminAuthorizationsResponse,
      ),
    placeholderData: keepPreviousData,
  });

/** What rules come to for an example; nothing is recorded. */
export const useTryLaw = () =>
  useMutation({
    mutationFn: (
      body: TryableRules & { measures: Record<string, number | string | string[]>; repeat: number },
    ) =>
      apiSend('POST', '/api/law/laws/preview', { body, schema: zPostApiAdminLawsPreviewResponse }),
  });

/** After a write, everything of the section is read again: a law, its list, its history. */
function useAfterWrite() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['law'] });
}

export function useCreateLaw() {
  const onSuccess = useAfterWrite();
  return useMutation({
    mutationFn: (body: LawDraft) => apiSend('POST', '/api/law/laws', { body, schema: zLaw }),
    onSuccess,
  });
}

/** The most laws `law` lists at once. */
const MOST_LAWS = 100;

/** Every law of a power, or of all, page after page. */
async function readLaws(authorityId: string | undefined): Promise<Law[]> {
  const laws: Law[] = [];
  for (let offset = 0, total = 1; offset < total; offset += MOST_LAWS) {
    const params = new URLSearchParams({ limit: String(MOST_LAWS), offset: String(offset) });
    if (authorityId) params.set('authorityId', authorityId);
    const page = await apiGet(`/api/law/laws?${params}`, zGetApiAdminLawsResponse);
    laws.push(...page.items);
    total = page.total;
  }
  return laws;
}

/** In force, on trial or announced: not over. */
export const stands = (law: Law) => !['ended', 'repealed'].includes(lawState(law));

/** Every law that stands, of a power or of all, read when it is asked for. */
export const useStandingLaws = () =>
  useMutation({
    mutationFn: async (authorityId: string | undefined) =>
      (await readLaws(authorityId)).filter(stands),
  });

/** Every law, over or not, to look through. */
export const useEveryLaw = (authorityId: string | undefined) =>
  useQuery({
    queryKey: ['law', 'laws', 'every', authorityId],
    queryFn: () => readLaws(authorityId),
    placeholderData: keepPreviousData,
  });

/** Writes laws one after the other; each answers its id, or why it was refused. */
export function useCreateLaws() {
  const onSettled = useAfterWrite();
  return useMutation({
    mutationFn: async (drafts: LawDraft[]) => {
      const results: ({ id: string } | { error: unknown })[] = [];
      for (const body of drafts) {
        try {
          const law = await apiSend('POST', '/api/law/laws', { body, schema: zLaw });
          results.push({ id: law?.id ?? '' });
        } catch (error) {
          results.push({ error });
        }
      }
      return results;
    },
    onSettled,
  });
}

/** Answers the new version, which has its own id. */
export function useAmendLaw() {
  const onSuccess = useAfterWrite();
  return useMutation({
    mutationFn: ({ id, change }: { id: string; change: LawAmendment }) =>
      apiSend('PATCH', lawPath(id), { body: change, schema: zLaw }),
    onSuccess,
  });
}

export function useRepealLaw() {
  const onSuccess = useAfterWrite();
  return useMutation({
    mutationFn: (id: string) => apiSend('POST', `${lawPath(id)}/repeal`, { schema: zLaw }),
    onSuccess,
  });
}

const zonePath = (id: string) => `/api/law/zones/${encodeURIComponent(id)}`;

/** Draws a zone, or moves the one of this `id`. */
export function useSaveZone() {
  const onSuccess = useAfterWrite();
  return useMutation({
    mutationFn: ({ id, zone }: { id: string | null; zone: PostApiAdminZonesData['body'] }) => {
      const { authorityId, placeId, ...shape } = zone;
      return id
        ? apiSend('PATCH', zonePath(id), {
            body: shape satisfies PatchApiAdminZonesByIdData['body'],
            schema: zZone,
          })
        : apiSend('POST', '/api/law/zones', {
            body: { authorityId, placeId, ...shape },
            schema: zZone,
          });
    },
    onSuccess,
  });
}

export function useRemoveZone() {
  const onSuccess = useAfterWrite();
  return useMutation({ mutationFn: (id: string) => apiSend('DELETE', zonePath(id)), onSuccess });
}

export function usePardonOffence() {
  const onSuccess = useAfterWrite();
  return useMutation({
    mutationFn: (id: string) =>
      apiSend('POST', `/api/law/offences/${encodeURIComponent(id)}/pardon`),
    onSuccess,
  });
}

export function useGrantAuthorization() {
  const onSuccess = useAfterWrite();
  return useMutation({
    mutationFn: (body: PostApiAdminAuthorizationsData['body']) =>
      apiSend('POST', '/api/law/authorizations', { body }),
    onSuccess,
  });
}

export function useRevokeAuthorization() {
  const onSuccess = useAfterWrite();
  return useMutation({
    mutationFn: (id: string) =>
      apiSend('POST', `/api/law/authorizations/${encodeURIComponent(id)}/revoke`),
    onSuccess,
  });
}
