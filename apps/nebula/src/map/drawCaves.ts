import type { Projection, Viewport } from '~/lib/camera';
import type { Cave } from '@dyingstar-admin/contracts/universesimulator';
import { directionTo } from '~/lib/caves';
import { INK } from './palette';
import { write } from './write';

const ROCK = '#8a7f99';
/** Farther than this (metres a pixel), a cave is not looked for. */
const NAMED_UNDER = 200;
/** Under it, its rooms and galleries show; their names under the second one. */
const PLAN_UNDER = 3;
const ROOMS_NAMED_UNDER = 0.8;

/** The caves under the ground looked at: a named mouth from far, their plan from close. */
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
    if (metresPerPixel < PLAN_UNDER) {
      ctx.save();
      ctx.strokeStyle = ctx.fillStyle = ROCK;
      ctx.globalAlpha = 0.55;
      ctx.lineCap = ctx.lineJoin = 'round';
      for (const { width, points } of cave.galleries) {
        ctx.beginPath();
        points.forEach((point, i) => {
          const { x, y } = toScreen(directionTo(point));
          if (i) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        });
        ctx.lineWidth = Math.max(2, width / metresPerPixel);
        ctx.stroke();
      }
      const rooms = cave.rooms.map((room) => ({ ...room, on: toScreen(directionTo(room.at)) }));
      for (const { on, radius } of rooms) {
        ctx.beginPath();
        ctx.arc(on.x, on.y, Math.max(3, radius / metresPerPixel), 0, 2 * Math.PI);
        ctx.fill();
      }
      ctx.restore();
      if (metresPerPixel < ROOMS_NAMED_UNDER)
        for (const { on, name } of rooms) write(ctx, name, on.x, on.y, 11);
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
