import { z } from 'zod';
import { cross, dot, normalize, type Item, type V } from '@dyingstar-admin/schemas';
import { bodyFacts } from '@/lib/bodies';
import mapColors from './mapColors.json';
import { sunOver } from './sky';

/** A star, a planet or a moon, as persistence holds it now. */
export interface Body {
  id: string;
  name: string;
  /** Its scene in the game (`tarsis_3`): what the game's data about it is filed under. */
  model: string;
  parentId: string | null;
  star: boolean;
  /** Relative to its parent, metres. */
  position: V;
  /** Normal of its orbit; the game's vertical when it cannot be told. */
  axis: V;
  radius: number;
  color: string;
  /** Rotation of the body, from its own frame to its parent's. */
  rotation: { w: number; x: number; y: number; z: number } | null;
}

/** Colour of each body on the game's star map (`scripts/map-colors.mjs`); grey without one. */
const MAP_COLORS: Record<string, string> = mapColors;
const STAR_COLOR = '#ffb733';
const UNKNOWN_COLOR = '#8a8aa0';
const UNKNOWN_RADIUS_KM = 1000;
const UP: V = [0, 1, 0];

const Point = z.object({ x: z.number(), y: z.number(), z: z.number() });
/** Two points of its orbit a moment apart, and its rotation, as the game keeps them. */
const Ephemeris = z.object({
  positions: z.array(Point).min(1),
  rotations: z.array(Point.extend({ w: z.number() })).optional(),
});
const vector = (p: z.infer<typeof Point>): V => [p.x, p.y, p.z];

export function toBody(item: Item): Body | null {
  const data = item.object_data;
  const scene = typeof data.scenename === 'string' ? data.scenename : '';
  const model = /([^/]+)\.tscn$/.exec(scene)?.[1] ?? '';
  const star = item.object_type === 'star';
  const ephemeris = Ephemeris.safeParse(data);
  const fixed = Point.safeParse(data.position);
  const first = ephemeris.success
    ? ephemeris.data.positions[0]
    : fixed.success
      ? fixed.data
      : undefined;
  if (!first) return null;
  const second = ephemeris.success ? ephemeris.data.positions[1] : undefined;
  const facts = bodyFacts(data.scenename);
  return {
    id: item.object_uuid,
    name: facts?.name ?? (typeof data.name === 'string' && data.name ? data.name : model),
    model,
    parentId: data.parent_id || null,
    star,
    position: vector(first),
    axis: (second && normalize(cross(vector(first), vector(second)))) || UP,
    radius: (facts?.radiusKm ?? UNKNOWN_RADIUS_KM) * 1000,
    color: star ? STAR_COLOR : (MAP_COLORS[model] ?? UNKNOWN_COLOR),
    rotation: (ephemeris.success && ephemeris.data.rotations?.[0]) || null,
  };
}

/** Where a body is from its star: its own place, and its planet's for a moon. */
export function fromStar(body: Body, bodies: ReadonlyMap<string, Body>): V {
  const parent = body.parentId ? bodies.get(body.parentId) : undefined;
  if (!parent) return body.position;
  const at = fromStar(parent, bodies);
  return [at[0] + body.position[0], at[1] + body.position[1], at[2] + body.position[2]];
}

/**
 * Direction of the star seen from a body, in the body's own frame (its latitudes and longitudes):
 * day and night on the map are the game's. A body the game's files say nothing of is lit from the
 * position it was saved at.
 */
export function sunDirection(body: Body, bodies: ReadonlyMap<string, Body>): V | null {
  const known = sunOver(body, bodies, Date.now() / 1000);
  if (known) return known;
  const at = fromStar(body, bodies);
  const sun = normalize([-at[0], -at[1], -at[2]]);
  if (!sun || !body.rotation) return sun;
  // The inverse rotation: the conjugate of the unit quaternion.
  const { w } = body.rotation;
  const q: V = [-body.rotation.x, -body.rotation.y, -body.rotation.z];
  const t = cross(q, sun).map((n) => n * 2) as V;
  const u = cross(q, t);
  return normalize([sun[0] + w * t[0] + u[0], sun[1] + w * t[1] + u[1], sun[2] + w * t[2] + u[2]]);
}

/** Whether the star is above the horizon of a place. */
export const isDay = (place: V, sun: V | null) => !sun || dot(place, sun) > 0;
