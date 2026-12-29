import { LRUCache } from 'lru-cache';
import { z } from 'zod';
import { ErrorCode, tileOf, type TerrainBody, type TerrainPaint } from '@dyingstar-admin/schemas';
import { ApiError, notFound } from '../lib/errors';
import { kept } from '../lib/kept';
import { openService } from '../lib/openService';
import {
  openEnvelope,
  readModifiers,
  stack,
  type ModifierPack,
  type Modifiers,
} from '../lib/modifiers';

export interface TerrainClientOptions {
  /** The tile service the game streams its ground from (`[stream] tiles_url`). */
  baseUrl: string;
  /** The versions it serves for an environment: `dev`, `preprod`, `prod`. */
  channel: string;
  timeoutMs: number;
}

/**
 * A channel's manifest (`DyingStar` › `scenes/planet/stream_channel.gd`). Bodies with a `dataset`
 * are not heights (`tarsis_3.mod`, `tarsis_3.lines`).
 */
const ManifestSchema = z.object({
  planets: z.record(
    z.string(),
    z.object({
      data_version: z.string(),
      dataset: z.string().optional(),
      nside_min: z.number().int().positive().optional(),
      nside_max: z.number().int().positive().optional(),
      shard_tiles: z.number().int().positive().default(4096),
    }),
  ),
});
type Paint = ModifierPack & { version: string; shardTiles: number; levels: ReadonlySet<number> };
interface Published {
  version: string;
  nsideMin: number;
  nsideMax: number;
  shardTiles: number;
  paint: Paint | null;
}

/** The modifiers of a body are published beside it, under its name and this. */
const MODIFIERS = '.mod';
/** Their own manifest: the words its tiles point to, and which levels say what. */
const ModifiersSchema = z.object({
  strings: z.array(z.string()),
  parts: z
    .object({ road: z.object({ record_layout: z.number() }).partial().optional() })
    .optional(),
  tile_counts: z.record(z.string(), z.record(z.string(), z.number())),
});
/** Tiles read and kept: the coarse ones weigh half a megabyte, of which a few kilobytes are used. */
const KEPT_BYTES = 48 * 1024 * 1024;

/** A channel moves when someone publishes: a few times a month. */
const MANIFEST_TTL_MS = 5 * 60_000;

const NOTHING: Modifiers = { zones: [], roads: [] };

const tilePath = (
  name: string,
  { version, shardTiles }: { version: string; shardTiles: number },
  nside: number,
  pixel: number,
) => `/${name}/${version}/n${nside}/f${Math.floor(pixel / shardTiles)}/f${pixel}.bin`;

/** Reads the ground the game publishes. It carries no secret and is never written from here. */
export function createTerrainClient({ baseUrl, channel, timeoutMs }: TerrainClientOptions) {
  const get = openService({ name: 'Terrain', baseUrl, timeoutMs });
  const modifiers = new LRUCache<string, Modifiers, Paint>({
    maxSize: KEPT_BYTES,
    // Numbers in arrays, and some room for what holds them.
    sizeCalculation: ({ zones, roads }) =>
      [...zones.map((z) => z.outline), ...roads.map((r) => r.line)].reduce(
        (sum, points) => sum + 120 + (points?.length ?? 0) * 8,
        64,
      ),
    fetchMethod: async (address, _stale, { context: paint }) => {
      const [name = '', nside = 0, pixel = 0] = address
        .split('/')
        .map((part, i) => (i ? Number(part) : part)) as [string, number, number];
      const res = await get(tilePath(name + MODIFIERS, paint, nside, pixel));
      if (!res) return NOTHING;
      const file = openEnvelope(new Uint8Array(await res.arrayBuffer()));
      if (!file) throw new ApiError(502, ErrorCode.upstreamError, 'Terrain answered no zones');
      return readModifiers(file, tileOf(nside, pixel), paint);
    },
  });
  async function readManifest(): Promise<Record<string, Published>> {
    const res = await get(`/channels/${encodeURIComponent(channel)}.json`);
    const manifest = ManifestSchema.safeParse(await res?.json().catch(() => null));
    if (!manifest.success) {
      throw new ApiError(502, ErrorCode.upstreamError, `No terrain channel "${channel}"`);
    }
    const { planets } = manifest.data;
    const bodies = await Promise.all(
      Object.entries(planets).map(async ([name, p]): Promise<[string, Published][]> => {
        if (p.dataset || !p.nside_min || !p.nside_max) return [];
        const beside = Object.hasOwn(planets, name + MODIFIERS) ? planets[name + MODIFIERS] : null;
        const body: Published = {
          version: p.data_version,
          nsideMin: p.nside_min,
          nsideMax: p.nside_max,
          shardTiles: p.shard_tiles,
          paint: beside
            ? await readPaint(name, beside.data_version, beside.shard_tiles).catch(() => null)
            : null,
        };
        return [[name, body]];
      }),
    );
    return Object.fromEntries(bodies.flat());
  }

  /** What tells the zones of a body; null when its modifiers are of other kinds. */
  async function readPaint(name: string, version: string, shardTiles: number) {
    const res = await get(`/${name}${MODIFIERS}/${version}/manifest.json`);
    const read = ModifiersSchema.safeParse(await res?.json().catch(() => null));
    if (!read.success) return null;
    const { strings, parts, tile_counts } = read.data;
    const levels = new Set(
      Object.entries(tile_counts).flatMap(([nside, kinds]) =>
        kinds.populate || kinds.road ? [Number(nside)] : [],
      ),
    );
    const roadLayout = parts?.road?.record_layout ?? 1;
    return levels.size > 0 ? { version, shardTiles, strings, levels, roadLayout } : null;
  }

  /** Only what the manifest lists is ever asked for: no address is built from the request. */
  async function find(name: string, nside: number, pixel: number): Promise<Published> {
    const all = await published();
    const body = Object.hasOwn(all, name) ? all[name] : undefined;
    if (
      !body ||
      nside < body.nsideMin ||
      nside > body.nsideMax ||
      !Number.isInteger(Math.log2(nside)) ||
      pixel >= 12 * nside * nside
    ) {
      throw notFound('No such terrain tile');
    }
    return body;
  }

  const published = kept(MANIFEST_TTL_MS, readManifest);

  return {
    async bodies(): Promise<Record<string, TerrainBody>> {
      return Object.fromEntries(
        Object.entries(await published()).map(([name, { version, nsideMin, nsideMax, paint }]) => [
          name,
          { version, nsideMin, nsideMax, paint: paint?.version ?? null },
        ]),
      );
    },

    /** A tile as published; null where there is none: its ancestor then tells all there is. */
    async tile(
      name: string,
      version: string,
      nside: number,
      pixel: number,
    ): Promise<ReadableStream | null> {
      const body = await find(name, nside, pixel);
      if (body.version !== version) throw notFound('No such terrain tile');
      const res = await get(tilePath(name, body, nside, pixel));
      return res?.body ?? null;
    },

    /** What the ground of a tile is made of, with the zones that cover it from further up. */
    async paint(
      name: string,
      version: string,
      nside: number,
      pixel: number,
    ): Promise<TerrainPaint> {
      const { paint, nsideMin } = await find(name, nside, pixel);
      if (paint?.version !== version) throw notFound('No such terrain tile');
      const read = async (level: number) =>
        paint.levels.has(level)
          ? ((await modifiers.fetch(
              [name, level, Math.floor(pixel / (nside / level) ** 2), version].join('/'),
              { context: paint },
            )) ?? NOTHING)
          : NOTHING;
      const above: number[] = [];
      for (let level = nside / 2; level >= nsideMin; level /= 2) above.push(level);
      const [own, ...over] = await Promise.all([nside, ...above].map(read));
      return {
        zones: stack(
          own?.zones ?? [],
          over.flatMap((m) => m.zones),
        ),
        roads: own?.roads ?? [],
      };
    },
  };
}
export type TerrainClient = ReturnType<typeof createTerrainClient>;
