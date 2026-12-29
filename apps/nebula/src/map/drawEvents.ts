import { EVENT_KINDS, EVENT_SIGNS, type EventKind, type Happening } from '~/lib/events';
import type { Cluster } from './cluster';
import { INK } from './palette';

/** By village, what the map announces, and the moment it is told at. */
export interface MapEvents {
  now: number;
  of: ReadonlyMap<string, readonly Happening[]>;
}

const DISC = 9;
const STEP = 22;
const RISE = 20;
/** Of the grid of 24 the signs are drawn on. */
const GLYPH = 12 / 24;

const paths = new Map<EventKind, Path2D>();
const pathOf = (kind: EventKind) => {
  const path = paths.get(kind) ?? new Path2D(EVENT_SIGNS[kind].path);
  paths.set(kind, path);
  return path;
};

/** The kinds met under a sign of the map: in how many villages, and whether one is under way. */
export function gather({ members }: Pick<Cluster, 'members'>, { now, of }: MapEvents) {
  return EVENT_KINDS.flatMap((kind) => {
    const met = members.flatMap((m) => {
      const events = of.get(m.id)?.filter((e) => e.kind === kind) ?? [];
      return events.length ? [events.some((e) => e.from <= now)] : [];
    });
    return met.length ? [{ kind, villages: met.length, begun: met.includes(true) }] : [];
  });
}

/** One disc a kind over a village, paler for what is still to come; answers where they stand. */
export function drawEvents(ctx: CanvasRenderingContext2D, cluster: Cluster, events: MapEvents) {
  const kinds = gather(cluster, events);
  if (kinds.length === 0) return null;
  const y = cluster.y - RISE;
  let x = cluster.x - ((kinds.length - 1) * STEP) / 2;
  for (const { kind, villages, begun } of kinds) {
    ctx.globalAlpha = begun ? 1 : 0.55;
    ctx.beginPath();
    ctx.arc(x, y, DISC, 0, Math.PI * 2);
    ctx.fillStyle = EVENT_SIGNS[kind].color;
    ctx.strokeStyle = INK.halo;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fill();
    ctx.save();
    ctx.translate(x - 12 * GLYPH, y - 12 * GLYPH);
    ctx.scale(GLYPH, GLYPH);
    ctx.strokeStyle = INK.space;
    ctx.lineWidth = 2.6;
    ctx.stroke(pathOf(kind));
    ctx.restore();
    ctx.globalAlpha = 1;
    if (villages > 1) {
      ctx.font = '600 10px Poppins, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = INK.halo;
      ctx.lineWidth = 3;
      ctx.strokeText(`${villages}`, x, y - DISC - 6);
      ctx.fillStyle = INK.text;
      ctx.fillText(`${villages}`, x, y - DISC - 6);
    }
    x += STEP;
  }
  return { x: cluster.x, y, r: DISC + ((kinds.length - 1) * STEP) / 2 };
}
