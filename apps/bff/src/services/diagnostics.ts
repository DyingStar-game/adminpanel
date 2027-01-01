import type { DiagnosticsResponse } from '@dyingstar-admin/schemas';
import routes from '@dyingstar-admin/contracts/routes';

const EXPECTED: Record<string, string[] | undefined> = routes;
/** Asked at once of a service. */
const AT_ONCE = 8;
const NOBODY = '00000000-0000-0000-0000-000000000000';

export type ServiceUrls = Record<string, string | undefined>;

/**
 * A route a service has not: a 404 it did not write itself. One of ours answers what it does not
 * find in JSON, and a route asked with the wrong method in 405: both are there.
 */
const absent = (res: Response) =>
  res.status === 404 && !res.headers.get('content-type')?.includes('json');

/** Only reads: each route is asked with a GET, and an id that is nobody's. */
async function look(name: string, url: string | undefined, token: string | undefined, ms: number) {
  if (!url) return { name, state: 'unset' as const, missing: [] };
  const root = url.replace(/\/+$/, '');
  const ask = (path: string) =>
    fetch(`${root}${path.replace(/\{[^}]+\}/g, NOBODY)}`, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
      signal: AbortSignal.timeout(ms),
    });
  try {
    await ask('/');
  } catch {
    return { name, state: 'unreachable' as const, missing: [] };
  }
  const paths = EXPECTED[name] ?? [];
  const missing: string[] = [];
  for (let i = 0; i < paths.length; i += AT_ONCE)
    await Promise.all(
      paths.slice(i, i + AT_ONCE).map(async (path) => {
        const res = await ask(path).catch(() => null);
        if (res && absent(res)) missing.push(path);
        void res?.body?.cancel();
      }),
    );
  return { name, state: 'ok' as const, missing: missing.sort() };
}

/** What each service answers, and what this version of it lacks. */
export async function diagnose(
  services: ServiceUrls,
  token: string | undefined,
  timeoutMs: number,
): Promise<DiagnosticsResponse> {
  return {
    services: await Promise.all(
      Object.entries(services).map(([name, url]) => look(name, url, token, timeoutMs)),
    ),
  };
}
