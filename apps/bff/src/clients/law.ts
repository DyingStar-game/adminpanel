import { z } from 'zod';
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
  zPatchApiAdminLawsByIdResponse,
  zPatchApiAdminZonesByIdResponse,
  zPostApiAdminZonesResponse,
  zPostApiAdminLawsByIdRepealResponse,
  zPostApiAdminLawsPreviewResponse,
  zPostApiAdminLawsResponse,
  zPostApiAdminLawsReviewResponse,
  zPostApiAdminOffencesByIdPardonResponse,
  zPostApiAdminAuthorizationsByIdRevokeResponse,
  zPostApiAdminAuthorizationsResponse,
} from '@dyingstar-admin/contracts/law';
import { createUpstream, type Method, type Query } from './upstream';

/** Who asks: their token, and the language they read. */
export interface LawCaller {
  token: string | undefined;
  language: string | undefined;
}

export interface LawClientOptions {
  /** `law`'s base URL, without `/api` (e.g. `http://service-law:3000`). */
  baseUrl: string;
  timeoutMs: number;
}

/**
 * HTTP client for `law` (contract pinned in `@dyingstar-admin/contracts/law`, ADR 0034). The panel
 * uses its Admin API only (`/api/admin/*`), always with the person's token: `law` checks itself who
 * may write a law (`narrator`) and who may put one in force (`narration_lead`).
 */
export function createLawClient({ baseUrl, timeoutMs }: LawClientOptions) {
  const upstream = createUpstream({ name: 'Law', baseUrl, timeoutMs });
  type Token = LawCaller;
  /** `law` words its refusals in the viewer's language. */
  const call = <T extends z.ZodType>(
    method: Method,
    { token, language }: Token,
    path: string,
    schema: T,
    options: { query?: Query; body?: unknown } = {},
  ) =>
    upstream.call(method, token, path, schema, {
      ...options,
      ...(language ? { headers: { 'Accept-Language': language } } : {}),
    });
  const get = <T extends z.ZodType>(who: Token, path: string, schema: T, query: Query = {}) =>
    call('GET', who, path, schema, { query });
  const at = (kind: 'laws' | 'offences' | 'authorizations' | 'zones', id: string) =>
    `/admin/${kind}/${encodeURIComponent(id)}`;

  return {
    catalogue: (token: Token) => get(token, '/admin/catalogue', zGetApiAdminCatalogueResponse),
    jurisdictions: (token: Token) =>
      get(token, '/admin/jurisdictions', zGetApiAdminJurisdictionsResponse),
    powers: (token: Token) => get(token, '/admin/powers', zGetApiAdminPowersResponse),
    zones: (token: Token) => get(token, '/admin/zones', zGetApiAdminZonesResponse),
    drawZone: (token: Token, body: unknown) =>
      call('POST', token, '/admin/zones', zPostApiAdminZonesResponse, { body }),
    moveZone: (token: Token, id: string, body: unknown) =>
      call('PATCH', token, at('zones', id), zPatchApiAdminZonesByIdResponse, { body }),
    removeZone: (token: Token, id: string) => call('DELETE', token, at('zones', id), z.unknown()),
    findings: (token: Token) =>
      get(token, '/admin/laws/findings', zGetApiAdminLawsFindingsResponse),
    laws: (token: Token, query: Query) =>
      get(token, '/admin/laws', zGetApiAdminLawsResponse, query),
    law: (token: Token, id: string) => get(token, at('laws', id), zGetApiAdminLawsByIdResponse),
    create: (token: Token, body: unknown) =>
      call('POST', token, '/admin/laws', zPostApiAdminLawsResponse, { body }),
    amend: (token: Token, id: string, body: unknown) =>
      call('PATCH', token, at('laws', id), zPatchApiAdminLawsByIdResponse, { body }),
    repeal: (token: Token, id: string) =>
      call('POST', token, `${at('laws', id)}/repeal`, zPostApiAdminLawsByIdRepealResponse),
    preview: (token: Token, body: unknown) =>
      call('POST', token, '/admin/laws/preview', zPostApiAdminLawsPreviewResponse, { body }),
    review: (token: Token, body: unknown) =>
      call('POST', token, '/admin/laws/review', zPostApiAdminLawsReviewResponse, { body }),
    offences: (token: Token, query: Query) =>
      get(token, '/admin/offences', zGetApiAdminOffencesResponse, query),
    pardon: (token: Token, id: string) =>
      call('POST', token, `${at('offences', id)}/pardon`, zPostApiAdminOffencesByIdPardonResponse),
    authorizations: (token: Token, query: Query) =>
      get(token, '/admin/authorizations', zGetApiAdminAuthorizationsResponse, query),
    grant: (token: Token, body: unknown) =>
      call('POST', token, '/admin/authorizations', zPostApiAdminAuthorizationsResponse, { body }),
    revoke: (token: Token, id: string) =>
      call(
        'POST',
        token,
        `${at('authorizations', id)}/revoke`,
        zPostApiAdminAuthorizationsByIdRevokeResponse,
      ),
  };
}

export type LawClient = ReturnType<typeof createLawClient>;
