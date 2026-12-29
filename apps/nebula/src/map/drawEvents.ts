import { FAMILIES, FAMILY_SIGNS, type Announced, type Family } from '~/lib/events';
import type { Cluster } from './cluster';
import { INK } from './palette';

const DISC = 9;
const STEP = 22;
const RISE = 20;
/** Of the grid of 24 the signs are drawn on. */
const GLYPH = 12 / 24;

const paths = new Map<Family, Path2D>();
const pathOf = (family: Family) => {
  const path = paths.get(family) ?? new Path2D(FAMILY_SIGNS[family].path);
  paths.set(family, path);
  return path;
};

/** The families met under a sign of the map: in how many villages, and whether one is under way. */
export function gather({ members }: Pick<Cluster, 'members'>, events: Announced) {
  return FAMILIES.flatMap((family) => {
    let [villages, begun] = [0, false];
    for (const { id } of members) {
      const under = events.get(id)?.get(family);
      if (under === undefined) continue;
      villages++;
      begun ||= under;
    }
    return villages ? [{ family, villages, begun }] : [];
  });
}

/** One disc a family over a village, paler for what is still to come; answers where they stand. */
export function drawEvents(ctx: CanvasRenderingContext2D, cluster: Cluster, events: Announced) {
  const met = gather(cluster, events);
  if (met.length === 0) return null;
  const y = cluster.y - RISE;
  let x = cluster.x - ((met.length - 1) * STEP) / 2;
  for (const { family, villages, begun } of met) {
    ctx.globalAlpha = begun ? 1 : 0.55;
    ctx.beginPath();
    ctx.arc(x, y, DISC, 0, Math.PI * 2);
    ctx.fillStyle = FAMILY_SIGNS[family].color;
    ctx.strokeStyle = INK.halo;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fill();
    ctx.save();
    ctx.translate(x - 12 * GLYPH, y - 12 * GLYPH);
    ctx.scale(GLYPH, GLYPH);
    ctx.strokeStyle = INK.space;
    ctx.lineWidth = 2.6;
    ctx.stroke(pathOf(family));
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
  return { x: cluster.x, y, r: DISC + ((met.length - 1) * STEP) / 2 };
}
