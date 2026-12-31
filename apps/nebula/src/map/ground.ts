import {
  FACE_RADIANS,
  FACE_TILES,
  tileAt,
  type HealpixTile,
  type TerrainBody,
  type TerrainPaint,
  type V,
} from '@dyingstar-admin/schemas';
import type { Projection, Viewport } from '~/lib/camera';
import { carve, heightIn, levelFor, readHeights, tilesInView, type Ground } from '~/lib/terrain';
import { TileStore } from '~/lib/tileStore';
import { GroundPainter, type Lighting, type Patch } from './groundPainter';

/** A zoom crosses many levels: only the one it settles on is asked for. */
const SETTLE_MS = 120;

/** One card, one painter, whichever body is looked at. */
let painter: GroundPainter | undefined;

/** Where the tiles of a body come from; null for one that is not published. */
export interface GroundSource {
  heights: (tile: HealpixTile, signal: AbortSignal) => Promise<ArrayBuffer | null>;
  paint: ((tile: HealpixTile, signal: AbortSignal) => Promise<TerrainPaint | null>) | null;
}

/** The ground of one body under the map: what is in view, as fine as the zoom needs. */
export class BodyGround {
  private readonly relief: TileStore<Ground>;
  private readonly rocks: TileStore<TerrainPaint> | null;
  private readonly watchers = new Set<() => void>();
  private level = { nside: 0, since: -Infinity };
  private span: readonly [number, number] | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private drawn: { key: string; parts: unknown[]; image: CanvasImageSource } | null = null;

  constructor(
    private readonly body: TerrainBody,
    /** The colour of its ground where no zone names a rock. */
    private readonly color: string,
    source: GroundSource,
  ) {
    this.relief = new TileStore(async (tile, signal) => {
      const file = await source.heights(tile, signal);
      const heights = file && (await readHeights(file));
      return heights && carve(tile, heights);
    }, this.changed);
    this.rocks = source.paint && new TileStore(source.paint, this.changed);
  }

  /** Told when there is more to draw. */
  watch(watcher: () => void) {
    this.watchers.add(watcher);
    return () => void this.watchers.delete(watcher);
  }

  /** The globe with its ground, over the whole view; null while there is none to show. */
  image(
    view: Viewport,
    projection: Projection,
    lighting: Omit<Lighting, 'color'>,
  ): CanvasImageSource | null {
    const { center, globe } = projection;
    const span = this.spread();
    const nside = levelFor(globe, this.body);
    const tiles = tilesInView(projection, view, nside);
    this.ask(nside, tiles);
    const patches = tiles.flatMap((tile): Patch[] => {
      const relief = this.relief.nearest(tile);
      const paint = this.rocks?.nearest(tile) ?? null;
      return relief || paint ? [{ tile, relief, paint }] : [];
    });
    if (patches.length === 0) return null;
    const key = [
      view.width,
      view.height,
      globe,
      ...center,
      ...projection.north,
      lighting.sun,
    ].join();
    const parts = patches.flatMap((p) => [p.relief?.value, p.paint?.value]);
    if (
      this.drawn?.key === key &&
      this.drawn.parts.length === parts.length &&
      this.drawn.parts.every((part, i) => part === parts[i])
    ) {
      return this.drawn.image;
    }
    painter ??= new GroundPainter();
    // Pixels between two heights, of the finest tile in view.
    const spacing = Math.min(
      ...patches.map(({ relief }) =>
        relief ? (globe * FACE_RADIANS) / (relief.tile.nside * relief.value.side) : Infinity,
      ),
    );
    const light = { ...lighting, color: this.color };
    const image = painter.paint(view, projection, light, patches, span, spacing);
    this.drawn = image && { key, parts, image };
    return image;
  }

  /**
   * Height of the ground under a direction, 0 to 1 between the lowest and highest a tile can tell;
   * null while unknown. The published tiles carry no metres.
   */
  heightAt(direction: V): number | null {
    const found = this.relief.nearest(tileAt(direction, Math.max(1, this.level.nside)));
    return found && heightIn(found.value, direction);
  }

  /** From the lowest to the highest ground of the body, told by its twelve coarsest tiles. */
  private spread(): readonly [number, number] {
    if (this.span) return this.span;
    const faces =
      this.body.nsideMin === 1 ? FACE_TILES.flatMap((t) => this.relief.nearest(t) ?? []) : [];
    if (faces.length < FACE_TILES.length) return [0, 1];
    const all = faces.flatMap((f) => [...f.value.texels.filter((_, i) => i % 4 === 3)]);
    all.sort((a, b) => a - b);
    const share = (k: number) => (all[Math.floor((all.length - 1) * k)] ?? 0) / 255;
    this.span = [share(0.02), share(0.98)];
    // Drawn again with it.
    this.drawn = null;
    return this.span;
  }

  close() {
    clearTimeout(this.timer);
    this.relief.want([]);
    this.rocks?.want([]);
    this.watchers.clear();
  }

  private readonly changed = () => {
    for (const watcher of this.watchers) watcher();
  };

  private ask(nside: number, tiles: HealpixTile[]) {
    const now = performance.now();
    const first = this.level.nside === 0;
    if (this.level.nside !== nside) {
      this.level = { nside, since: first ? -Infinity : now };
      clearTimeout(this.timer);
      if (!first) this.timer = setTimeout(this.changed, SETTLE_MS + 5);
    }
    const wanted = now - this.level.since >= SETTLE_MS ? tiles : [];
    // The coarsest first: something to see at once, under whatever comes later. All twelve: they
    // also tell the lowest and highest ground of the body.
    this.relief.want(this.body.nsideMin === 1 ? [...FACE_TILES, ...wanted] : wanted);
    this.rocks?.want(wanted);
  }
}
