import { ErrorCode } from '@dyingstar-admin/schemas';
import { ApiError } from './errors';

/**
 * Reads a service that asks for no token and answers more than JSON (terrain tiles, weather
 * tables): its failures told as the panel's, null where it has nothing. The game services that
 * take a token go through `clients/upstream.ts`.
 */
export function openService({
  name,
  baseUrl,
  timeoutMs,
}: {
  name: string;
  baseUrl: string;
  timeoutMs: number;
}) {
  const root = baseUrl.replace(/\/+$/, '');
  return async (path: string): Promise<Response | null> => {
    let res: Response;
    try {
      res = await fetch(`${root}${path}`, { signal: AbortSignal.timeout(timeoutMs) });
    } catch (error) {
      if (error instanceof Error && error.name === 'TimeoutError') {
        throw new ApiError(504, ErrorCode.upstreamTimeout, `${name} did not answer`);
      }
      throw new ApiError(502, ErrorCode.upstreamUnreachable, `${name} is unreachable`);
    }
    if (res.status === 404) return null;
    if (!res.ok) throw new ApiError(502, ErrorCode.upstreamError, `${name} answered ${res.status}`);
    return res;
  };
}
