import type { V } from '@dyingstar-admin/schemas';
import type { Projection, Viewport } from '~/lib/camera';
import { groundAxes } from '~/lib/weather';
import type { ZoneSpot } from '~/lib/zones';
import { INK } from './palette';

const SIDES = 40;
/** Smaller than this on the screen, a zone is a dot one can still pick. */
const LEAST_PIXELS = 5;
/** Those the game made step back behind those people drew. */
const MADE = '#a6a6ba';

export interface ZoneHit {
  kind: 'zone';
  id: string;
  x: number;
  y: number;
  r: number;
}

/** The zones as circles lying on the ground, whatever the lean of the view. */
export function drawZones(
  ctx: CanvasRenderingContext2D,
  view: Viewport,
  { toScreen }: Pick<Projection, 'toScreen'>,
  zones: readonly ZoneSpot[],
  metresPerPixel: number,
  bodyRadius: number,
  picked: string | undefined,
): ZoneHit[] {
  const hits: ZoneHit[] = [];
  for (const { id, name, at, radiusM, drawn } of zones) {
    const middle = toScreen(at);
    const r = Math.max(LEAST_PIXELS, radiusM / metresPerPixel);
    if (!middle.front) continue;
    if (middle.x < -r || middle.y < -r || middle.x > view.width + r || middle.y > view.height + r)
      continue;
    const { east, north } = groundAxes(at);
    const reach = (r * metresPerPixel) / bodyRadius;
    ctx.beginPath();
    for (let i = 0; i < SIDES; i++) {
      const angle = (i / SIDES) * 2 * Math.PI;
      const [u, v] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
      const edge: V = [
        at[0] + east[0] * u + north[0] * v,
        at[1] + east[1] * u + north[1] * v,
        at[2] + east[2] * u + north[2] * v,
      ];
      const { x, y } = toScreen(edge);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = ctx.strokeStyle = drawn ? INK.gold : MADE;
    ctx.globalAlpha = id === picked ? 0.35 : 0.16;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = id === picked ? 2.5 : 1.5;
    ctx.stroke();
    if (drawn && name && r > 3 * LEAST_PIXELS) {
      ctx.font = '500 12px Poppins, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = INK.halo;
      ctx.lineWidth = 3;
      ctx.strokeText(name, middle.x, middle.y);
      ctx.fillStyle = INK.text;
      ctx.fillText(name, middle.x, middle.y);
    }
    hits.push({ kind: 'zone', id, x: middle.x, y: middle.y, r });
  }
  // The small ones first: a large zone does not hide those inside it.
  return hits.sort((a, b) => a.r - b.r);
}
