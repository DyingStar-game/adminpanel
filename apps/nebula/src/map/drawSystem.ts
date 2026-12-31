import { cross, normalize, type V } from '@dyingstar-admin/schemas';
import { fromStar, type Body } from '~/lib/bodies';
import { createLabelSpace } from './cluster';
import { INK, shade } from './palette';

/** A body on screen, for the pointer. */
export interface BodySpot {
  body: Body;
  x: number;
  y: number;
  r: number;
}

export interface SystemView {
  zoom: number;
  x: number;
  y: number;
}

export interface SystemScene {
  bodies: readonly Body[];
  /** What waits on each body. */
  alerts: ReadonlyMap<string, number>;
  hovered: string | null;
}

/** Seen from above at this angle, sine and cosine. */
const TILT = { sin: 0.52, cos: 0.854 };
/** Distances are squeezed, so that the inner planets are not all inside the star. */
const SQUEEZE = 0.42;
const RING_STEPS = 128;

const flatten = ([x, y, z]: V): [number, number] => [x, z * TILT.sin - y * TILT.cos];

/**
 * The bodies on their orbits, where the game has them now: true directions, squeezed distances,
 * enlarged sizes. Orbits are drawn as circles through each body, in its own plane.
 */
export function drawSystem(
  ctx: CanvasRenderingContext2D,
  size: { width: number; height: number },
  view: SystemView,
  { bodies, alerts, hovered }: SystemScene,
): BodySpot[] {
  ctx.fillStyle = INK.space;
  ctx.fillRect(0, 0, size.width, size.height);
  const known = new Map(bodies.map((b) => [b.id, b]));
  const planets = bodies.filter((b) => !b.star && !b.parentId);
  const farthest = Math.max(1, ...planets.map((b) => Math.hypot(...b.position)));
  const reach = Math.min(size.width * 0.47, (size.height * 0.45) / TILT.sin) * view.zoom;
  const cx = size.width / 2 + view.x;
  const cy = size.height / 2 + view.y;
  const spots: BodySpot[] = [];
  const names: Name[] = [];

  const orbit = (body: Body, ox: number, oy: number, radius: number) => {
    const u = normalize(body.position);
    if (!u) return { x: ox, y: oy };
    const v = normalize(cross(body.axis, u)) ?? ([0, 0, 1] as V);
    const at = (angle: number) => {
      const c = Math.cos(angle) * radius;
      const s = Math.sin(angle) * radius;
      const [x, y] = flatten([u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s]);
      return { x: ox + x, y: oy + y };
    };
    const arc = (from: number, to: number) => {
      ctx.beginPath();
      for (let i = 0; i <= RING_STEPS; i++) {
        const p = at(from + ((to - from) * i) / RING_STEPS);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    };
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(200, 190, 180, 0.16)';
    arc(0, Math.PI * 2);
    // Where it comes from: the direction of its journey at a glance.
    ctx.strokeStyle = 'rgba(232, 220, 205, 0.5)';
    arc(-0.6, 0);
    return at(0);
  };

  const ball = (body: Body, x: number, y: number, r: number) => {
    // Lit from the star's side.
    const toStar = normalize(fromStar(body, known).map((n) => -n) as V);
    const [lx, ly] = toStar ? flatten(toStar) : [0, 0];
    const light = ctx.createRadialGradient(x + lx * r * 0.6, y + ly * r * 0.6, 0, x, y, r * 1.5);
    light.addColorStop(0, body.color);
    light.addColorStop(1, shade(body.color, 0.22));
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (hovered === body.id) {
      ctx.strokeStyle = INK.gold;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, r + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    spots.push({ body, x, y, r });
  };

  const star = bodies.find((b) => b.star);
  const starRadius = 26 * Math.sqrt(view.zoom);
  if (star) {
    const glow = ctx.createRadialGradient(cx, cy, starRadius * 0.6, cx, cy, starRadius * 2.6);
    glow.addColorStop(0, 'rgba(255, 183, 51, 0.5)');
    glow.addColorStop(1, 'rgba(255, 183, 51, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - starRadius * 3, cy - starRadius * 3, starRadius * 6, starRadius * 6);
    ctx.fillStyle = star.color;
    ctx.beginPath();
    ctx.arc(cx, cy, starRadius, 0, Math.PI * 2);
    ctx.fill();
    spots.push({ body: star, x: cx, y: cy, r: starRadius });
  }

  for (const planet of planets) {
    const radius =
      starRadius * 1.3 +
      (reach - starRadius * 1.3) * (Math.hypot(...planet.position) / farthest) ** SQUEEZE;
    const { x, y } = orbit(planet, cx, cy, radius);
    const r = (5 + 15 * (planet.radius / 7e7) ** 0.45) * Math.sqrt(view.zoom);
    const moons = bodies
      .filter((b) => b.parentId === planet.id)
      .sort((a, b) => Math.hypot(...a.position) - Math.hypot(...b.position));
    moons.forEach((moon, i) => {
      const at = orbit(moon, x, y, r + (7 + i * 6) * Math.sqrt(view.zoom));
      ball(moon, at.x, at.y, Math.max(2, 2.4 * Math.sqrt(view.zoom)));
    });
    ball(planet, x, y, r);
    names.push({ planet, x, y, reach: r + 8 + moons.length * 3 * Math.sqrt(view.zoom) });
  }
  writeNames(ctx, names, spots, alerts, hovered);
  return spots;
}

interface Name {
  planet: Body;
  x: number;
  y: number;
  /** Where its moons end. */
  reach: number;
}

/** Names last, over every planet: beside its own, wherever there is room, what waits first. */
function writeNames(
  ctx: CanvasRenderingContext2D,
  names: Name[],
  spots: readonly BodySpot[],
  alerts: ReadonlyMap<string, number>,
  hovered: string | null,
) {
  const room = createLabelSpace();
  for (const { body, x, y, r } of spots) if (!body.parentId) room(x - r, y - r, r * 2, r * 2);
  const waits = ({ planet }: Name) => alerts.get(planet.id) ?? 0;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (const name of names.sort((a, b) => waits(b) - waits(a))) {
    const { planet, x, y, reach } = name;
    const waiting = waits(name);
    const strong = waiting > 0 || hovered === planet.id;
    ctx.font = `${strong ? 600 : 400} 14px Poppins, sans-serif`;
    ctx.textAlign = 'left';
    const text = ctx.measureText(planet.name).width;
    const width = text + (waiting ? 26 : 0);
    const [left, top] = [
      [x + reach, y],
      [x - reach - width, y],
      [x - width / 2, y + reach + 8],
      [x - width / 2, y - reach - 8],
    ].find(([lx = 0, ly = 0]) => room(lx, ly - 9, width, 18)) ?? [x + reach, y];
    if (left === undefined || top === undefined) continue;
    ctx.strokeStyle = INK.halo;
    ctx.lineWidth = 4;
    ctx.strokeText(planet.name, left, top);
    ctx.fillStyle = strong ? INK.text : INK.soft;
    ctx.fillText(planet.name, left, top);
    if (!waiting) continue;
    ctx.fillStyle = INK.waiting;
    ctx.beginPath();
    ctx.arc(left + text + 15, top, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK.space;
    ctx.font = '600 11px Poppins, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(waiting > 99 ? '99+' : String(waiting), left + text + 15, top + 0.5);
  }
}
