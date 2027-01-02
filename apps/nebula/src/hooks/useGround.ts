import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  pixelOf,
  TerrainPaintSchema,
  TerrainResponseSchema,
  type HealpixTile,
} from '@dyingstar-admin/schemas';
import { apiGet } from '@/lib/api';
import type { Body } from '~/lib/bodies';
import { tileRefused } from '~/lib/diagnostics';
import { baseColor } from '~/lib/paint';
import { BodyGround } from '~/map/ground';

/** One file of the ground; null where the game left it out. */
async function read(path: string, { nside, ...tile }: HealpixTile, signal: AbortSignal) {
  const address = `/api/terrain/${path}/${nside}/${pixelOf({ nside, ...tile })}`;
  const res = await fetch(address, { signal });
  if (!res.ok) {
    tileRefused(`${path}/${nside}`, res.status);
    throw new Error(`Terrain answered ${res.status}`);
  }
  return res.status === 204 ? null : res;
}

/** The ground of a body, where the game publishes it; null elsewhere: it stays a plain disc. */
export function useGround(body: Body | undefined): BodyGround | null {
  const { data } = useQuery({
    queryKey: ['terrain'],
    queryFn: () => apiGet('/api/terrain', TerrainResponseSchema),
    staleTime: Infinity,
    retry: false,
    enabled: !!body,
  });
  const model = body?.model;
  const color = body?.color;
  const published =
    model && data && Object.hasOwn(data.bodies, model) ? data.bodies[model] : undefined;
  const ground = useMemo(() => {
    if (!model || !color || !published) return null;
    const { version, paint } = published;
    return new BodyGround(published, baseColor(model, color), {
      heights: async (tile, signal) =>
        (await read(`${model}/${version}`, tile, signal))?.arrayBuffer() ?? null,
      paint:
        paint === null
          ? null
          : async (tile, signal) => {
              const res = await read(`${model}/${paint}/paint`, tile, signal);
              return res && TerrainPaintSchema.parse(await res.json());
            },
    });
  }, [model, color, published]);
  useEffect(() => () => ground?.close(), [ground]);
  return ground;
}
