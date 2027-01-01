import type { GameMap } from '@dyingstar-admin/contracts/universesimulator';
import type { Projection } from '~/lib/camera';
import { borders, middleOf } from '~/lib/serverZones';
import { write } from './write';

export type Server = GameMap['servers'][number];

/** One colour a server, the same from one look to the next since they come sorted by name. */
const COLOURS = ['#4fd1c5', '#f6ad55', '#b794f4', '#fc8181', '#68d391', '#63b3ed'];

/** The part of the planet each game server simulates: its borders, its name and its players. */
export function drawServers(
  ctx: CanvasRenderingContext2D,
  { toScreen }: Pick<Projection, 'toScreen'>,
  servers: readonly Server[],
  radius: number,
  players: (server: Server) => string,
) {
  servers.forEach((server, i) => {
    ctx.save();
    ctx.strokeStyle = COLOURS[i % COLOURS.length] ?? '#4fd1c5';
    ctx.lineWidth = 2;
    for (const zone of server.zones) {
      for (const run of borders(zone, radius)) {
        ctx.beginPath();
        let drawing = false;
        for (const point of run) {
          const { x, y, front } = toScreen(point);
          if (front && drawing) ctx.lineTo(x, y);
          else if (front) ctx.moveTo(x, y);
          drawing = front;
        }
        ctx.stroke();
      }
    }
    ctx.restore();
    for (const zone of server.zones) {
      const at = toScreen(middleOf(zone, radius));
      // Those of a whole planet would all fall on one spot: stacked.
      if (at.front) write(ctx, players(server), at.x, at.y + (zone.bounds ? 0 : i * 16), 12);
    }
  });
}
