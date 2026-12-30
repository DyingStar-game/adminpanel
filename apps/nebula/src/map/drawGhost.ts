import { addScaled, type V } from '@dyingstar-admin/schemas';
import type { Projection } from '~/lib/camera';
import { INK } from './palette';

/** What is being placed: where it would stand, where it looks, where it comes from. */
export interface Ghost {
  at: V;
  facing: V | null;
  from: V | undefined;
}

/** Pixels from its middle to the tip of its arrow. */
const REACH = 26;

/** An arrow where the thing would stand, and the way it would go. */
export function drawGhost(
  ctx: CanvasRenderingContext2D,
  { toScreen }: Pick<Projection, 'toScreen'>,
  { at, facing, from }: Ghost,
  /** Radians of the body a pixel covers. */
  perPixel: number,
) {
  const here = toScreen(at);
  if (!here.front) return;
  ctx.strokeStyle = ctx.fillStyle = INK.gold;
  ctx.lineWidth = 2;
  const start = from && toScreen(from);
  if (start?.front) {
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(here.x, here.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.arc(here.x, here.y, 11, 0, 2 * Math.PI);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.stroke();
  if (!facing) return;
  const tip = toScreen(addScaled(at, facing, REACH * perPixel));
  const angle = Math.atan2(tip.y - here.y, tip.x - here.x);
  const wing = (side: number): [number, number] => [
    tip.x - 9 * Math.cos(angle + side),
    tip.y - 9 * Math.sin(angle + side),
  ];
  ctx.beginPath();
  ctx.moveTo(here.x, here.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.moveTo(...wing(0.6));
  ctx.lineTo(tip.x, tip.y);
  ctx.lineTo(...wing(-0.6));
  ctx.stroke();
}
