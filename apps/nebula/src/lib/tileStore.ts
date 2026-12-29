import { parentOf, pixelOf, type HealpixTile } from '@dyingstar-admin/schemas';

export const keyOf = (tile: HealpixTile) => `${tile.nside}/${pixelOf(tile)}`;

/** Something known of a tile, or of one above it that covers it. */
export interface Found<T> {
  tile: HealpixTile;
  value: T;
}

const PARALLEL = 6;
/** Some ten screens. */
const KEPT = 800;
const RETRY_MS = 15_000;

/**
 * What is known of a body tile by tile: asks only for what is looked at, drops what no longer is,
 * and keeps the last screens in memory. The browser's own cache holds the rest.
 */
export class TileStore<T> {
  /** Null: nothing published there, the tile above tells all there is. */
  private readonly known = new Map<string, T | null>();
  private readonly loading = new Map<string, AbortController>();
  private readonly failed = new Map<string, number>();
  private queue: HealpixTile[] = [];

  constructor(
    private readonly load: (tile: HealpixTile, signal: AbortSignal) => Promise<T | null>,
    /** Something arrived. */
    private readonly arrived: () => void,
  ) {}

  /** The finest there is in memory for a tile. */
  nearest(tile: HealpixTile): Found<T> | null {
    for (let at: HealpixTile | null = tile; at; at = parentOf(at)) {
      const key = keyOf(at);
      const value = this.known.get(key);
      if (value === null || value === undefined) continue;
      // Used last, dropped last.
      this.known.delete(key);
      this.known.set(key, value);
      return { tile: at, value };
    }
    return null;
  }

  /**
   * Asks for these tiles, in that order, and for nothing else any more. The game leaves out the
   * tiles that would tell no more than the one above (plains): that one is asked for instead.
   */
  want(tiles: readonly HealpixTile[]) {
    const wanted = new Map<string, HealpixTile>();
    for (const tile of tiles) {
      let at: HealpixTile | null = tile;
      while (at && this.known.get(keyOf(at)) === null) at = parentOf(at);
      if (at) wanted.set(keyOf(at), at);
    }
    for (const [key, request] of this.loading) {
      if (!wanted.has(key)) {
        request.abort();
        this.loading.delete(key);
      }
    }
    this.queue = [...wanted].flatMap(([key, tile]) =>
      this.known.has(key) || this.loading.has(key) || (this.failed.get(key) ?? 0) > Date.now()
        ? []
        : [tile],
    );
    this.pump();
  }

  private pump() {
    while (this.loading.size < PARALLEL) {
      const tile = this.queue.shift();
      if (!tile) return;
      const request = new AbortController();
      this.loading.set(keyOf(tile), request);
      void this.fetch(tile, request);
    }
  }

  private async fetch(tile: HealpixTile, request: AbortController) {
    const key = keyOf(tile);
    try {
      const value = await this.load(tile, request.signal);
      if (request.signal.aborted) return;
      this.known.set(key, value);
      this.forget();
      this.arrived();
    } catch {
      // The map does without: what is above, or the plain disc.
      if (!request.signal.aborted) this.failed.set(key, Date.now() + RETRY_MS);
    } finally {
      if (this.loading.get(key) === request) this.loading.delete(key);
      this.pump();
    }
  }

  private forget() {
    for (const key of this.known.keys()) {
      if (this.known.size <= KEPT) return;
      this.known.delete(key);
    }
  }
}
