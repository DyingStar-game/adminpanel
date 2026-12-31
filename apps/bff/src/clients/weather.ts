import { z } from 'zod';
import {
  ErrorCode,
  WeatherSystemSchema,
  type WeatherGrid,
  type WeatherSystem,
} from '@dyingstar-admin/schemas';
import { ApiError } from '../lib/errors';
import { kept } from '../lib/kept';
import { openService } from '../lib/openService';
import { readPng16 } from '../lib/png16';

export interface WeatherClientOptions {
  /** `weather`'s base URL (e.g. `http://service-weather:9400`). */
  baseUrl: string;
  timeoutMs: number;
}

/** Five degrees a cell: its storms are ten times wider. */
const COLUMNS = 72;
const ROWS = 36;
/** The service moves its weather every 30 s. */
const KEPT_MS = 20_000;
const BODIES_KEPT_MS = 5 * 60_000;
const KELVIN = 273.15;

const BodiesSchema = z.object({
  bodies: z.array(
    z.object({
      name: z.string(),
      horizon_uuid: z.string().nullable(),
      has_atmosphere: z.boolean(),
    }),
  ),
});
const FieldSchema = z.object({
  w: z.literal(COLUMNS),
  h: z.literal(ROWS),
  values: z.array(z.number()).length(COLUMNS * ROWS),
});
const SystemsSchema = z.object({
  systems: z.array(
    z.object({
      // Its `id` is a 64-bit number, which JavaScript would round: birth and kind stand for it.
      born_at: z.number(),
      kind: z.string(),
      centre_lat_deg: z.number(),
      centre_lon_deg: z.number(),
      sigma_m: z.number(),
    }),
  ),
});
const ModelSchema = z.object({ model: z.object({ status: z.string() }) });
const TableSchema = z.object({ min: z.number(), max: z.number() });

/** Layers of the service's model by formula, and tables of its full model of the air. */
const LAYERS = {
  windEast: { field: 'wind_east', table: 'u_bas', digits: 1, from: 0 },
  windNorth: { field: 'wind_north', table: 'v_bas', digits: 1, from: 0 },
  temperature: { field: 'temperature', table: 't_bas', digits: 1, from: KELVIN },
  dust: { field: 'dust', table: 'poussiere', digits: 2, from: 0 },
  // The full model has dry air only.
  rain: { field: 'precipitation', table: null, digits: 2, from: 0 },
} as const;
type Layer = keyof typeof LAYERS;

export interface BodyWeather {
  grid: WeatherGrid;
  systems: WeatherSystem[];
}

/**
 * The game's weather, read from its service (`services/weather`), which has no other use of the
 * panel: it is a pure reading, weather is changed through the game's own objects.
 *
 * Its longitudes grow the way the game's do, the other way round from the panel's map (ADR 0018):
 * they are turned here, once.
 */
export function createWeatherClient({ baseUrl, timeoutMs }: WeatherClientOptions) {
  const service = openService({ name: 'Weather', baseUrl, timeoutMs });
  const get = (path: string) => service(`/api/v1${path}`);

  async function read<T extends z.ZodType>(path: string, schema: T): Promise<z.infer<T> | null> {
    const res = await get(path);
    if (!res) return null;
    const parsed = schema.safeParse(await res.json().catch(() => null));
    if (!parsed.success) {
      throw new ApiError(502, ErrorCode.upstreamError, 'Weather returned an unexpected payload');
    }
    return parsed.data;
  }

  const bodies = kept(BODIES_KEPT_MS, async () => {
    const all = await read('/bodies', BodiesSchema);
    return new Map(
      (all?.bodies ?? []).flatMap((b) =>
        b.horizon_uuid && b.has_atmosphere ? [[b.horizon_uuid, encodeURIComponent(b.name)]] : [],
      ),
    );
  });

  /** The same layer from the full model, whose tables are finer than our grid; null without one. */
  async function table(
    body: string,
    name: string,
  ): Promise<((column: number, row: number) => number) | null> {
    const [range, png] = await Promise.all([
      read(`/${body}/atmosphere/tables/${name}.json`, TableSchema),
      get(`/${body}/atmosphere/tables/${name}.png`),
    ]);
    const image = png && readPng16(new Uint8Array(await png.arrayBuffer()));
    if (!range || !image) return null;
    return (column, row) => {
      const x = Math.floor(((column + 0.5) * image.width) / COLUMNS);
      const y = Math.floor(((row + 0.5) * image.height) / ROWS);
      const share = (image.values[y * image.width + x] ?? 0) / 65_535;
      return range.min + (range.max - range.min) * share;
    };
  }

  async function layer(body: string, id: Layer, full: boolean): Promise<number[]> {
    const { field, table: name, digits, from } = LAYERS[id];
    let value: ((column: number, row: number) => number) | null = null;
    if (full) value = name ? await table(body, name) : () => 0;
    else {
      const got = await read(`/${body}/fields?layer=${field}&w=${COLUMNS}&h=${ROWS}`, FieldSchema);
      if (got) value = (column, row) => got.values[row * COLUMNS + column] ?? 0;
    }
    if (!value) throw new ApiError(502, ErrorCode.upstreamError, `Weather has no layer "${id}"`);
    const out: number[] = [];
    for (let row = 0; row < ROWS; row++) {
      for (let column = COLUMNS - 1; column >= 0; column--) {
        out.push(Number((value(column, row) - from).toFixed(digits)) + 0);
      }
    }
    return out;
  }

  /** Whether the game follows the full model there: only while that one runs. */
  const isFull = async (body: string) =>
    (await read(`/${body}/atmosphere`, ModelSchema))?.model.status === 'running';

  async function systemsOf(body: string): Promise<WeatherSystem[]> {
    const got = await read(`/${body}/systems`, SystemsSchema);
    return (got?.systems ?? []).flatMap((s) => {
      const system = WeatherSystemSchema.safeParse({
        id: `${s.kind}/${s.born_at}`,
        kind: s.kind,
        lat: s.centre_lat_deg,
        lon: -s.centre_lon_deg,
        radius: s.sigma_m,
      });
      return system.success ? [system.data] : [];
    });
  }

  async function readBody(body: string): Promise<BodyWeather> {
    const full = await isFull(body);
    const ids = Object.keys(LAYERS) as Layer[];
    const [systems, ...layers] = await Promise.all([
      full ? [] : systemsOf(body),
      ...ids.map((id) => layer(body, id, full)),
    ]);
    const grid = Object.fromEntries(ids.map((id, i) => [id, layers[i] ?? []])) as Record<
      Layer,
      number[]
    >;
    return { grid: { columns: COLUMNS, rows: ROWS, ...grid }, systems };
  }

  const known = new Map<string, () => Promise<BodyWeather>>();

  return {
    /** The weather over a body; null where there is no air. */
    async of(uuid: string): Promise<BodyWeather | null> {
      const body = (await bodies()).get(uuid);
      if (!body) return null;
      const now = known.get(body) ?? kept(KEPT_MS, () => readBody(body));
      known.set(body, now);
      return now();
    },
  };
}
export type WeatherClient = ReturnType<typeof createWeatherClient>;
