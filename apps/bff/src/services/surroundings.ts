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

/** What stands near a place of a body, among its direct children. */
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
      ...(typeof floors === 'number' ? { homes: [count(rows), count(cols), floors] } : {}),
      ...(text(mineral_id) && text(ground_color)
        ? { rock: { color: colour(ground_color), mineral: text(mineral_id) } }
        : {}),
    };
  };
  return { items: near.slice(0, MAX_SURROUNDINGS).map(toStanding), total: near.length };
}
