import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { directionOf, latLonOf } from '@dyingstar-admin/schemas';
import { createApp } from '../app';
import { createTerrainClient } from '../clients/terrain';
import { writeTile } from '../lib/modifiers.fixture';
import { mswServer } from '../test/harness';
import { createStaticDefinitions } from '../testing';

const TILES = 'http://tiles.test';
const manifest = {
  planets: {
    tarsis_3: { data_version: 'v1', nside_min: 1, nside_max: 64, shard_tiles: 4096 },
    'tarsis_3.mod': { data_version: 'm1', dataset: 'modifiers', shard_tiles: 4096 },
    tarsis_4: { data_version: 'v1', nside_min: 1, nside_max: 1, shard_tiles: 4096 },
    'tarsis_3.dust': { data_version: 'd1', dataset: 'file' },
  },
};
const modifiers = {
  strings: ['rock_type', 'corundum_red', 'plateau', 'railway'],
  parts: { road: { record_layout: 2 } },
  tile_counts: { 1: { populate: 2, road: 1 }, 2: { mountain: 1 }, 4: { populate: 1 } },
};
const asked: string[] = [];
beforeEach(() => {
  asked.splice(0);
  mswServer.use(
    http.get(`${TILES}/*`, ({ request }) => {
      const path = request.url.slice(TILES.length);
      asked.push(path);
      if (path === '/channels/dev.json') return HttpResponse.json(manifest);
      if (path === '/tarsis_3.mod/m1/manifest.json') return HttpResponse.json(modifiers);
      if (path === '/tarsis_3.mod/m1/n1/f0/f0.bin') {
        const points: [number, number][] = [
          [450_000_000, 300_000_000],
          [450_000_000, 310_000_000],
        ];
        const tile = writeTile(
          [{ covers: 0, rank: 3, props: [[0, 1]] }],
          [
            { metres: 8, points },
            { metres: 4, type: 3, points },
          ],
        );
        return HttpResponse.arrayBuffer(tile.slice().buffer);
      }
      if (path === '/tarsis_3/v1/n64/f1/f5000.bin')
        return HttpResponse.arrayBuffer(new ArrayBuffer(9));
      return new HttpResponse('nothing', { status: 404 });
    }),
  );
});

const client = (channel = 'dev') =>
  createTerrainClient({ baseUrl: `${TILES}/`, channel, timeoutMs: 1000 });
const app = (channel?: string) =>
  createApp({
    auth: false,
    definitions: createStaticDefinitions(),
    terrain: client(channel),
  });

describe('terrain', () => {
  it('lists the bodies with heights, reading the channel once', async () => {
    const bff = app();
    for (let i = 0; i < 2; i++) {
      expect(await (await bff.request('/api/terrain')).json()).toEqual({
        bodies: {
          tarsis_3: { version: 'v1', nsideMin: 1, nsideMax: 64, paint: 'm1' },
          tarsis_4: { version: 'v1', nsideMin: 1, nsideMax: 1, paint: null },
        },
      });
    }
    expect(asked).toEqual(['/channels/dev.json', '/tarsis_3.mod/m1/manifest.json']);
  });

  it('relays a tile from its shard, to be kept for good', async () => {
    const res = await app().request('/api/terrain/tarsis_3/v1/64/5000');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('immutable');
    expect((await res.arrayBuffer()).byteLength).toBe(9);
  });

  it('tells what a tile is made of, with the zones covering it from further up', async () => {
    const bff = app();
    for (let i = 0; i < 2; i++) {
      const res = await bff.request('/api/terrain/tarsis_3/m1/paint/4/5');
      expect(res.headers.get('cache-control')).toContain('immutable');
      expect(await res.json()).toEqual({
        zones: [{ rock: 'corundum_red', color: null, outline: null }],
        roads: [],
      });
    }
    // Levels without zones are not asked for, and what was read is kept.
    expect(asked.filter((path) => path.includes('.mod/m1/n')).sort()).toEqual([
      '/tarsis_3.mod/m1/n1/f0/f0.bin',
      '/tarsis_3.mod/m1/n4/f0/f5.bin',
    ]);
  });

  it('gives the roads around a place, railways left out', async () => {
    const terrain = client();
    expect(await terrain.roadsVersion('tarsis_3')).toBe('m1');
    // The game counts longitudes the other way round.
    const roads = await terrain.roadsAround('tarsis_3', [directionOf(30, -45)]);
    expect(roads).toHaveLength(1);
    const { lat, lon } = latLonOf(roads[0]?.[1] ?? [1, 0, 0]);
    expect(lat).toBeCloseTo(31, 2);
    expect(lon).toBeCloseTo(-45, 2);
    expect(await terrain.roadsVersion('tarsis_4')).toBeNull();
    expect(await terrain.roadsAround('tarsis_4', [[1, 0, 0]])).toEqual([]);
  });

  it('says without an error that a tile was not published', async () => {
    expect((await app().request('/api/terrain/tarsis_3/v1/2/3')).status).toBe(204);
  });

  it('asks the service only for what its manifest lists', async () => {
    const bff = app();
    for (const [path, status] of [
      ['tarsis_9/v1/1/0', 404],
      ['constructor/v1/1/0', 404],
      ['tarsis_3/v0/1/0', 404],
      ['tarsis_3/v1/3/0', 404],
      ['tarsis_3/v1/128/0', 404],
      ['tarsis_3/v1/1/12', 404],
      ['tarsis_3/v1/1/-1', 400],
      ['tarsis_3/v1/paint/1/0', 404],
      ['tarsis_3/m1/paint/128/0', 404],
      ['tarsis_4/m1/paint/1/0', 404],
      ['..%2Fchannels/v1/1/0', 404],
    ] as const) {
      expect((await bff.request(`/api/terrain/${path}`)).status, path).toBe(status);
    }
    expect(asked).toEqual(['/channels/dev.json', '/tarsis_3.mod/m1/manifest.json']);
  });

  it('tells a channel that does not exist, and has no ground without a service', async () => {
    expect((await app('nope').request('/api/terrain')).status).toBe(502);
    const without = createApp({ auth: false, definitions: createStaticDefinitions() });
    expect(await (await without.request('/api/terrain')).json()).toEqual({ bodies: {} });
    expect((await without.request('/api/terrain/tarsis_3/v1/1/0')).status).toBe(404);
  });
});
