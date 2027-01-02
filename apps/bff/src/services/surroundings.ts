import { z } from 'zod';
import {
  azimuthalEquidistant,
  basisFromEuler,
  cross,
  directionOf,
  dot,
  normalize,
  Vec3Schema,
  type Item,
  type Standing,
  type Surroundings,
  type V,
} from '@dyingstar-admin/schemas';

/** Given at most, the nearest first: more than the densest city holds. */
export const MAX_SURROUNDINGS = 3_000;

const round = (n: number, digits: number) => Number(n.toFixed(digits)) + 0;
const text = (value: unknown) => (typeof value === 'string' && value ? value : null);
/** The game writes a colour as `rrggbb`, with or without its transparency. */
const colour = (value: unknown) => {
  const hex = /^#?([0-9a-f]{6})(?:[0-9a-f]{2})?$/i.exec(text(value) ?? '')?.[1];
  return hex ? `#${hex.toLowerCase()}` : null;
};
const count = (value: unknown) => (typeof value === 'number' && value > 0 ? value : 1);

/** Shown of a crowd when the game sets no limit (`CrowdSnapshot.DEFAULT_DRAW_CAP`). */
const CROWD_SHOWN = 300;
/** A village's crowd as the game shares it (`CrowdSnapshot.to_wire`, `CrowdRules.to_wire`). */
function crowdOf(data: Item['object_data']): Standing['crowd'] {
  const { crowd_seed, crowd_size, crowd_cap, crowd_rules, crowd_held } = data;
  const seed = text(crowd_seed);
  if (!seed || typeof crowd_size !== 'number') return undefined;
  const rules = (text(crowd_rules) ?? '').split(';').map(Number);
  const rule = (i: number) => (Number.isFinite(rules[i]) ? (rules[i] as number) : 0);
  const cap = typeof crowd_cap === 'number' && crowd_cap > 0 ? crowd_cap : CROWD_SHOWN;
  return {
    seed,
    size: crowd_size,
    shown: Math.min(crowd_size, cap),
    curfew: rule(1),
    settled: rule(2),
    shift: rule(6),
    held: (text(crowd_held) ?? '').split(',').filter(Boolean).map(Number).filter(Number.isFinite),
  };
}

/** What stands near a place of a body, among its direct children. */
/** A free seat is saved as an empty name. */
function takenSeats(seats: unknown): Record<string, string> | undefined {
  if (!seats || typeof seats !== 'object') return undefined;
  const taken = Object.entries(seats).filter(
    (seat): seat is [string, string] => typeof seat[1] === 'string' && seat[1] !== '',
  );
  return taken.length ? Object.fromEntries(taken) : undefined;
}

const Metres = z.record(z.string(), z.number()).catch({});

/** A mine has no seed until the game drew it. */
function mineOf({ type, seed, style, faces, gallery_max_m: limits }: Record<string, unknown>) {
  if (type !== 'mine' || typeof seed !== 'number' || !seed) return undefined;
  return {
    seed,
    style: typeof style === 'string' ? style : '',
    faces: Metres.parse(faces ?? {}),
    limits: Metres.parse(limits ?? {}),
  };
}

export function surroundings(
  children: readonly Item[],
  { lat, lon, radius }: { lat: number; lon: number; radius: number },
): Surroundings {
  const center = directionOf(lat, lon);
  const east = normalize(cross([0, 1, 0], center)) ?? ([1, 0, 0] as V);
  const north = cross(center, east);
  const near = children.flatMap((item) => {
    const position = Vec3Schema.safeParse(item.object_data.position);
    if (!position.success) return [];
    const { x, y, z } = position.data;
    const distance = Math.hypot(x, y, z);
    if (distance === 0) return [];
    const direction: V = [x / distance, y / distance, z / distance];
    if (dot(direction, center) <= 0) return [];
    const at = azimuthalEquidistant(center, distance)(direction);
    const away = Math.hypot(at.x, at.y);
    return away <= radius ? [{ item, at, distance, away }] : [];
  });
  near.sort((a, b) => a.away - b.away);

  const toStanding = ({ item, at, distance }: (typeof near)[number]): Standing => {
    const { rotation, name, scenename, rows, cols, floors, spawn_scene } = item.object_data;
    const { ground_color, mineral_id } = item.object_data;
    const euler = Vec3Schema.safeParse(rotation);
    const [right] = basisFromEuler(euler.success ? euler.data : { x: 0, y: 0, z: 0 });
    const crowd = crowdOf(item.object_data);
    const seats = takenSeats(item.object_data.seats);
    const mine = mineOf(item.object_data);
    const { alarm: state, alarm_since: since } = item.object_data;
    return {
      object_uuid: item.object_uuid,
      object_type: item.object_type,
      name: text(name),
      scene: text(scenename),
      x: round(at.x, 2),
      z: round(-at.y, 2),
      distance: round(distance, 2),
      turn: round(Math.atan2(dot(right, north), dot(right, east)), 4),
      ...(text(spawn_scene) ? { layout: spawn_scene as string } : {}),
      ...(crowd ? { crowd } : {}),
      ...(seats ? { seats } : {}),
      ...(mine ? { mine } : {}),
      ...(text(state) && typeof since === 'number' && since > 0
        ? { alarm: { state: state as string, since } }
        : {}),
      ...(typeof floors === 'number' ? { homes: [count(rows), count(cols), floors] } : {}),
      ...(text(mineral_id) && text(ground_color)
        ? { rock: { color: colour(ground_color), mineral: text(mineral_id) } }
        : {}),
    };
  };
  return { items: near.slice(0, MAX_SURROUNDINGS).map(toStanding), total: near.length };
}
