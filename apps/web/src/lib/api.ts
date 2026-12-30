import { i18n } from '@/i18n';
import type { z } from 'zod';
import { ApiErrorSchema, type ApiErrorBody } from '@dyingstar-admin/schemas';

/** Error raised for non-2xx BFF responses, carrying the HTTP status and parsed body. */
export class ApiError extends Error {
  /** Error code of the BFF body (`ALREADY_EXISTS`, `EDIT_CONFLICT`…), when it has one. */
  readonly code: string | null;
  readonly details: unknown;

  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    const parsed = ApiErrorSchema.safeParse(body);
    super(parsed.success ? parsed.data.message : `BFF request failed with status ${status}`);
    this.code = parsed.success ? parsed.data.error : null;
    this.details = parsed.success ? parsed.data.details : undefined;
  }

  /** The BFF error body, when the response carried one. */
  get apiBody(): ApiErrorBody | null {
    const parsed = ApiErrorSchema.safeParse(this.body);
    return parsed.success ? parsed.data : null;
  }
}

/**
 * What an app adds to each write, and hears of each refusal: Nebula says up to which change of the
 * others one had seen (ADR 0037). The panel says nothing, and is never refused for it.
 */
export const writes: {
  headers: () => Record<string, string>;
  refused: (error: ApiError) => void;
} = { headers: () => ({}), refused: () => undefined };

const send = (method: string, path: string, body?: unknown, more: Record<string, string> = {}) => {
  const url = new URL(path, window.location.origin);
  const headers: Record<string, string> = {
    Accept: 'application/json',
    // The panel's language, not the browser's: a service words its refusals in it.
    'Accept-Language': i18n.language,
  };
  Object.assign(headers, method === 'GET' ? more : writes.headers());
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return fetch(url, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
};

/** The answer's body; throws on a refusal. */
async function read(method: string, res: Response): Promise<unknown> {
  const payload: unknown = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const error = new ApiError(res.status, payload);
    if (method !== 'GET') writes.refused(error);
    throw error;
  }
  return payload;
}

async function request(method: string, path: string, body?: unknown): Promise<unknown> {
  return read(method, await send(method, path, body));
}

/** What was last read of the large answers asked for again and again, and its mark. */
const kept = new Map<string, { etag: string; data: unknown }>();

/**
 * `apiGet` for a large answer polled often: the server sends nothing when it is still the same, and
 * the very same object is given back, so nothing is parsed nor drawn again.
 */
export async function apiGetKept<T extends z.ZodType>(
  path: string,
  schema: T,
): Promise<z.infer<T>> {
  const before = kept.get(path);
  const res = await send('GET', path, undefined, before ? { 'If-None-Match': before.etag } : {});
  if (before && res.status === 304) return before.data as z.infer<T>;
  const data = schema.parse(await read('GET', res));
  const etag = res.headers.get('etag');
  if (etag) kept.set(path, { etag, data });
  return data;
}

/** Fetches a BFF endpoint and validates the JSON response against a Zod schema. */
export async function apiGet<T extends z.ZodType>(path: string, schema: T): Promise<z.infer<T>> {
  return schema.parse(await request('GET', path));
}

/** Sends a write to the BFF; validates the response when a schema is given (none for 204). */
export async function apiSend<T extends z.ZodType>(
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  { body, schema }: { body?: unknown; schema?: T } = {},
): Promise<z.infer<T> | null> {
  const payload = await request(method, path, body);
  return schema ? schema.parse(payload) : null;
}
