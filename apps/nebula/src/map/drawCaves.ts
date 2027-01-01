import type { Cave } from '@dyingstar-admin/contracts/universesimulator';
import type { Projection, Viewport } from '~/lib/camera';
import { directionTo } from '~/lib/caves';
import { INK } from './palette';
import { write } from './write';

const ROCK = '#8a7f99';
/** Farther than this (metres a pixel), a cave is not looked for. */
const NAMED_UNDER = 200;
const ROOMS_NAMED_UNDER = 0.8;

/**
 * The names of the caves: over their mouths from far, over their rooms from close. Their rock is
 * drawn with the towns (`village/caveTown.ts`).
 */
export function drawCaves(
  ctx: CanvasRenderingContext2D,
  view: Viewport,
  { toScreen }: Pick<Projection, 'toScreen'>,
  caves: readonly Cave[],
  metresPerPixel: number,
) {
  if (metresPerPixel > NAMED_UNDER) return;
  const margin = 300 / metresPerPixel;
  for (const cave of caves) {
    const mouth = toScreen(directionTo(cave.entrance));
    const out =
      mouth.x < -margin ||
      mouth.y < -margin ||
      mouth.x > view.width + margin ||
      mouth.y > view.height + margin;
    if (!mouth.front || out) continue;
    if (metresPerPixel < ROOMS_NAMED_UNDER)
      for (const room of cave.rooms) {
        const { x, y } = toScreen(directionTo(room.at));
        write(ctx, room.name, x, y, 11);
      }
    ctx.beginPath();
    ctx.arc(mouth.x, mouth.y, 5, 0, 2 * Math.PI);
    ctx.fillStyle = INK.halo;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = ROCK;
    ctx.stroke();
    write(ctx, cave.name, mouth.x, mouth.y - 14, 12);
  }
}
