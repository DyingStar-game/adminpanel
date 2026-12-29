import { deflateSync } from 'node:zlib';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { DustWallCalledSchema, WeatherSchema } from '@dyingstar-admin/schemas';
import { createPersistenceMock, PERSISTENCE_URL } from '@dyingstar-admin/testing';
import { createApp } from '../app';
import { createWeatherClient } from '../clients/weather';
import { mswServer } from '../test/harness';
import { createStaticDefinitions } from '../testing';

const URL_ = 'http://weather.test';
const [W, H] = [72, 36];
const RADIUS = 6_000_000;
const item = (object_type: string, object_uuid: string, object_data: Record<string, unknown>) =>
  ({ object_type, object_uuid, object_data }) as never;
/** On the equator, at the game's longitude 90 (−Z). */
const village = item('poi_village', 'v1', {
  name: 'M0001',
  parent_id: 'p1',
  position: { x: 0, y: 0, z: -RADIUS },
});

/** A 16-bit grey PNG, each row with another of the format's filters. */
function png(width: number, height: number, value: (x: number, y: number) => number) {
  const chunk = (kind: string, data: Buffer) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(data.length);
    head.write(kind, 4);
    return Buffer.concat([head, data, Buffer.alloc(4)]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header.set([16, 0], 8);
  const rows = Array.from({ length: height }, (_, y) => {
    const row = Buffer.alloc(width * 2);
    for (let x = 0; x < width; x++) row.writeUInt16BE(value(x, y), x * 2);
    return row;
  });
  const lines = rows.map((row, y) => {
    const up = rows[y - 1] ?? Buffer.alloc(row.length);
    const out = Buffer.alloc(row.length + 1);
    out[0] = y % 5;
    row.forEach((byte, i) => {
      const [a, b, c] = [row[i - 2] ?? 0, up[i] ?? 0, up[i - 2] ?? 0];
      const p = a + b - c;
      const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
      const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      out[i + 1] = (byte - ([0, a, b, (a + b) >> 1, paeth][y % 5] ?? 0)) & 255;
    });
    return out;
  });
  return Buffer.concat([
    Buffer.alloc(8),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(lines))),
  ]);
}

let model: string | null;
let wind: number;
beforeEach(() => {
  model = null;
  wind = 10;
  const body = (path: string, answer: (url: URL) => Response) =>
    http.get(`${URL_}/api/v1${path}`, ({ request }) => answer(new URL(request.url)));
  mswServer.use(
    body('/bodies', () =>
      HttpResponse.json({
        bodies: [
          { name: 'Tarsis 1', horizon_uuid: 'p1', has_atmosphere: true },
          { name: 'Moon', horizon_uuid: 'm1', has_atmosphere: false },
        ],
      }),
    ),
    body('/Tarsis%201/atmosphere', () =>
      model
        ? HttpResponse.json({ model: { status: model } })
        : new HttpResponse(null, { status: 404 }),
    ),
    body('/Tarsis%201/systems', () =>
      HttpResponse.json({
        systems: ['dust_storm', 'unheard_of'].map((kind) => ({
          kind,
          born_at: 5,
          centre_lat_deg: 10,
          centre_lon_deg: 20,
          sigma_m: 1000,
        })),
      }),
    ),
    body('/Tarsis%201/fields', (url) => {
      const layer = url.searchParams.get('layer');
      const values = Array.from({ length: W * H }, (_, i) =>
        layer === 'temperature' ? 273.15 + (i % W) : layer === 'wind_east' ? wind : 0,
      );
      return HttpResponse.json({ w: W, h: H, values });
    }),
    body('/Tarsis%201/atmosphere/tables/:file', (url) =>
      url.pathname.endsWith('.json')
        ? HttpResponse.json({ min: 0, max: 655.35 })
        : HttpResponse.arrayBuffer(new Uint8Array(png(W, H, (x, y) => x * 100 + y)).buffer),
    ),
  );
});

function setup() {
  const persistence = createPersistenceMock([village]);
  mswServer.use(...persistence.handlers);
  const app = createApp({
    auth: false,
    persistenceUrl: PERSISTENCE_URL,
    readCacheTtlMs: 0,
    definitions: createStaticDefinitions([
      { type: 'poi_village', channels: [] },
      { type: 'dust_wall', channels: [] },
    ] as never),
    weather: createWeatherClient({ baseUrl: URL_, timeoutMs: 1000 }),
    audit: () => undefined,
  });
  const read = async (uuid = 'p1') =>
    WeatherSchema.parse(await (await app.request(`/api/weather/${uuid}`)).json());
  const call = (uuid: string, of = 'v1') =>
    app.request(`/api/weather/${uuid}/dust-walls`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ village: of }),
    });
  return { app, read, call };
}

describe('weather', () => {
  it("gives a body's weather on the panel's longitudes, the other way round from the game's", async () => {
    const { grid, systems } = await setup().read();
    // The game's last column comes first.
    expect(grid?.temperature.slice(0, 2)).toEqual([W - 1, W - 2]);
    expect(systems).toEqual([
      { id: 'dust_storm/5', kind: 'dust_storm', lat: 10, lon: -20, radius: 1000 },
    ]);
  });

  it('follows the full model of the air while it runs, as the game does', async () => {
    model = 'running';
    const { grid, systems } = await setup().read();
    // Column 71 of rows 0 to 4: one row for each filter of the format.
    const first = [0, 1, 2, 3, 4].map((row) => grid?.windEast[row * W]);
    expect(first).toEqual([71, 71, 71, 71, 71].map((n) => expect.closeTo(n, 0)));
    expect(grid?.dust[W]).toBeCloseTo(71.01, 2);
    expect(systems).toEqual([]);
    model = 'warming';
    expect((await setup().read()).systems).toHaveLength(1);
  });

  it('has none where there is no air', async () => {
    expect(await setup().read('m1')).toMatchObject({ grid: null, systems: [], walls: [] });
  });

  it('calls a wall of dust upwind of a village, there in three minutes', async () => {
    const { read, call } = setup();
    const res = await call('p1');
    expect(res.status).toBe(201);
    const { wall, reachesAt } = DustWallCalledSchema.parse(await res.json());
    expect(reachesAt - wall.bornAt).toBeCloseTo(180);
    // The village is at the panel's −90; the wind goes east, where the panel's longitudes fall.
    const metres = ((wall.lon + 90) * Math.PI * RADIUS) / 180;
    expect(metres).toBeGreaterThan(2700);
    expect(metres).toBeLessThan(3900);
    expect(wall).toMatchObject({ east: 1, north: 0, lat: 0 });
    // Its tail is past the village before it goes.
    expect(wall.diesAt - wall.bornAt).toBeGreaterThan(900);
    expect((await read()).walls).toEqual([wall]);
  });

  it('comes from the south in a calm, and only on a village of a body with air', async () => {
    wind = 0.2;
    const { call } = setup();
    const { wall } = DustWallCalledSchema.parse(await (await call('p1')).json());
    expect(wall).toMatchObject({ east: 0, north: 1 });
    expect((await call('m1')).status).toBe(404);
    expect((await call('p1', 'nobody')).status).toBe(404);
  });

  it('makes a wall vanish, and nothing else', async () => {
    const { app, call, read } = setup();
    const { wall } = DustWallCalledSchema.parse(await (await call('p1')).json());
    const remove = (id: string, of = 'p1') =>
      app.request(`/api/weather/${of}/dust-walls/${id}`, { method: 'DELETE' });
    expect((await remove('v1')).status).toBe(404);
    expect((await remove(wall.id, 'm1')).status).toBe(404);
    expect((await read()).walls).toHaveLength(1);
    expect((await remove(wall.id)).status).toBe(204);
    expect((await read()).walls).toEqual([]);
  });
});
