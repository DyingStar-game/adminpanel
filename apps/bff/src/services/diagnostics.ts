import type { DiagnosticsResponse } from '@dyingstar-admin/schemas';
import routes from '@dyingstar-admin/contracts/routes';
import { pathsIn } from '@dyingstar-admin/contracts/routesOf';

const EXPECTED: Record<string, string[] | undefined> = routes;
/** Asked at once of a service. */
const AT_ONCE = 8;
const NOBODY = '00000000-0000-0000-0000-000000000000';

export type ServiceUrls = Record<string, string | undefined>;

/** A 404 the service did not write itself. */
const absent = (res: Response) =>
  res.status === 404 && !res.headers.get('content-type')?.includes('json');

/** A path whatever its parameters are called. */
const shape = (path: string) => path.replace(/\{[^}]+\}/g, '{}');

type Ask = (path: string) => Promise<Response>;

/**
 * Which of `paths` a service has not, by one of two ways. One that answers an unknown route with a
 * bare 404 is asked for each (a route asked with the wrong method answers 405: it is there). The
 * others answer everything in JSON: their published contract is read instead.
 */
async function missingOf(ask: Ask, paths: readonly string[]) {
  const probed = await ask('/api/admin/no-such-route');
  void probed.body?.cancel();
  if (!absent(probed)) {
    const published = await ask('/openapi.yaml');
    if (!published.ok) return [];
    const has = new Set(pathsIn(await published.text()).map(shape));
    return paths.filter((path) => !has.has(shape(path)));
  }
  const missing: string[] = [];
  for (let i = 0; i < paths.length; i += AT_ONCE)
    await Promise.all(
      paths.slice(i, i + AT_ONCE).map(async (path) => {
        const res = await ask(path).catch(() => null);
        if (res && absent(res)) missing.push(path);
        void res?.body?.cancel();
      }),
    );
  return missing.sort();
}

/** Only reads: GETs, and an id that is nobody's. */
async function look(name: string, url: string | undefined, token: string | undefined, ms: number) {
  if (!url) return { name, state: 'unset' as const, missing: [] };
  const root = url.replace(/\/+$/, '');
  const ask: Ask = (path) =>
    fetch(`${root}${path.replace(/\{[^}]+\}/g, NOBODY)}`, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
      signal: AbortSignal.timeout(ms),
    });
  try {
    const missing = await missingOf(ask, EXPECTED[name] ?? []);
    return { name, state: 'ok' as const, missing };
  } catch {
    return { name, state: 'unreachable' as const, missing: [] };
  }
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
