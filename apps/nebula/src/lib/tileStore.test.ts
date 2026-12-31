import { describe, expect, it, vi } from 'vitest';
import { FACE_TILES, type HealpixTile } from '@dyingstar-admin/schemas';
import { keyOf, TileStore } from './tileStore';

const [a, b, c] = FACE_TILES as [HealpixTile, HealpixTile, HealpixTile];
const child: HealpixTile = { nside: 2, face: 0, x: 1, y: 0 };
const settled = () => new Promise((done) => setTimeout(done, 20));

describe('TileStore', () => {
  it('gives the tile above while the wanted one is missing, and asks for each once', async () => {
    const load = vi.fn((tile: HealpixTile) => Promise.resolve(tile.nside === 1 ? 'above' : null));
    const arrived = vi.fn();
    const store = new TileStore(load, arrived);
    store.want([a, child]);
    expect(store.nearest(child)).toBeNull();
    await vi.waitFor(() => expect(arrived).toHaveBeenCalledTimes(2));
    expect(store.nearest(child)).toEqual({ tile: a, value: 'above' });
    store.want([a, child]);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('climbs to the finest tile published over a plain', async () => {
    const asked: number[] = [];
    const plain: HealpixTile = { nside: 16, face: 4, x: 5, y: 6 };
    const store: TileStore<string> = new TileStore(
      (tile) => {
        asked.push(tile.nside);
        return Promise.resolve(tile.nside === 4 ? 'here' : null);
      },
      () => store.want([plain]),
    );
    store.want([plain]);
    await vi.waitFor(() =>
      expect(store.nearest(plain)).toEqual({
        tile: { nside: 4, face: 4, x: 1, y: 1 },
        value: 'here',
      }),
    );
    expect(asked).toEqual([16, 8, 4]);
  });

  it('drops what is no longer looked at', () => {
    const signals = new Map<string, AbortSignal>();
    const store = new TileStore((tile, signal) => {
      signals.set(keyOf(tile), signal);
      return new Promise(() => {});
    }, vi.fn());
    store.want([a, b]);
    store.want([b, c]);
    expect([...signals].map(([key, s]) => [key, s.aborted])).toEqual([
      ['1/0', true],
      ['1/1', false],
      ['1/2', false],
    ]);
  });

  it('waits before asking again for what failed', async () => {
    const load = vi.fn(() => Promise.reject(new Error('down')));
    const store = new TileStore(load, vi.fn());
    store.want([a]);
    await settled();
    store.want([a]);
    expect(load).toHaveBeenCalledTimes(1);
  });
});
