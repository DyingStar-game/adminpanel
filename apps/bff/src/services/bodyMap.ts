import {
  azimuthalEquidistant,
  latLonOf,
  normalize,
  toParentFrame,
  Vec3Schema,
  type BodyMapResponse,
  type Item,
  type MapPoint,
  type V,
} from '@dyingstar-admin/schemas';

/** Above this altitude an item is in orbit: listed, not drawn (ADR 0018). */
export const ORBIT_ALTITUDE = 50_000;

const round = (n: number, digits: number) => Number(n.toFixed(digits)) + 0;

const positionOf = (item: Item): V | null => {
  const position = Vec3Schema.safeParse(item.object_data.position);
  return position.success ? [position.data.x, position.data.y, position.data.z] : null;
};

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? (sorted[mid] as number)
    : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2;
}

/**
 * Projection frame of a body's map: centre direction and reference radius. Computed from the
 * items on the first map, then reused: computed on every refresh, it followed the loaded items
 * (shown types, moving vehicles) and every point shifted, faking moves.
 */
export interface BodyFrame {
  center: V;
  referenceRadius: number;
}

/**
 * Map of a celestial body (ADR 0018) from its direct children and the items placed through one
 * of them (players in their building). Positions are relative to the body centre. `parentPool`
 * holds the children an item may be placed through even when they are not drawn (players stay
 * on the map with their buildings hidden); `children` by default.
 */
export function buildBodyMap(
  body: Item,
  children: Item[],
  placed: Item[],
  frame?: BodyFrame,
  parentPool: Item[] = children,
): Omit<BodyMapResponse, 'counts' | 'omitted'> & { frame: BodyFrame | null } {
  const located: { item: Item; via: string | null; world: V; up?: number }[] = [];
  const parents = new Map<string, { world: V; item: Item }>();
  for (const child of children) {
    const world = positionOf(child);
    if (!world) continue;
    located.push({ item: child, via: null, world });
  }
  for (const child of parentPool) {
    const world = positionOf(child);
    if (world) parents.set(child.object_uuid, { world, item: child });
  }
  for (const item of placed) {
    const parent = parents.get(item.object_data.parent_id ?? '');
    const local = positionOf(item);
    if (!parent || !local) continue;
    const rotation = Vec3Schema.safeParse(parent.item.object_data.rotation);
    const world = toParentFrame(
      local,
      parent.world,
      rotation.success ? rotation.data : { x: 0, y: 0, z: 0 },
    );
    located.push({ item, via: parent.item.object_uuid, world, up: local[1] });
  }

  // Ground level from every child of the body, drawn or not (all hidden, it would be 0).
  const referenceRadius =
    frame?.referenceRadius ?? median([...parents.values()].map((p) => Math.hypot(...p.world)));
  const entries = located.flatMap((l) => {
    const distance = Math.hypot(...l.world);
    const direction = normalize(l.world);
    return direction ? [{ ...l, direction, altitude: distance - referenceRadius }] : [];
  });
  const drawn = entries.filter((e) => e.altitude <= ORBIT_ALTITUDE);

  const sum = drawn.reduce<V>(
    (acc, e) => [acc[0] + e.direction[0], acc[1] + e.direction[1], acc[2] + e.direction[2]],
    [0, 0, 0],
  );
  const mean = normalize(sum);
  const center = frame?.center ?? mean ?? ([0, 0, 1] as V);
  const project = azimuthalEquidistant(center, referenceRadius);

  const toPoint = (e: (typeof entries)[number]): MapPoint => {
    const { lat, lon } = latLonOf(e.direction);
    const { x, y } = project(e.direction);
    const name = e.item.object_data.name;
    return {
      object_uuid: e.item.object_uuid,
      object_type: e.item.object_type,
      name: typeof name === 'string' && name ? name : null,
      via: e.via,
      lat: round(lat, 6),
      lon: round(lon, 6),
      altitude: round(e.altitude, 1),
      x: round(x, 2),
      y: round(y, 2),
      ...(e.item.object_data.is_npc === true ? { npc: true as const } : {}),
      ...(e.up === undefined ? {} : { up: round(e.up, 1) }),
    };
  };
  const centerLatLon = latLonOf(center);
  const bodyName = body.object_data.name;

  return {
    body: {
      object_uuid: body.object_uuid,
      object_type: body.object_type,
      name: typeof bodyName === 'string' && bodyName ? bodyName : null,
    },
    referenceRadius: round(referenceRadius, 1),
    center: { lat: round(centerLatLon.lat, 6), lon: round(centerLatLon.lon, 6) },
    points: drawn.map(toPoint),
    inOrbit: entries.filter((e) => e.altitude > ORBIT_ALTITUDE).map(toPoint),
    // No frame from an empty map: the next one with points sets it.
    frame: frame ?? (mean ? { center, referenceRadius } : null),
  };
}

/**
 * A position relative to the body centre placed on its map frame (ADR 0018), as the map places
 * its points: latitude / longitude, altitude above the frame's ground, projected metres. Null for
 * the centre itself (no direction). Used for `universesimulator`'s warehouses (ADR 0025).
 */
export function projectOnFrame(
  frame: BodyFrame,
  position: V,
): { lat: number; lon: number; altitude: number; x: number; y: number } | null {
  const direction = normalize(position);
  if (!direction) return null;
  const { lat, lon } = latLonOf(direction);
  const { x, y } = azimuthalEquidistant(frame.center, frame.referenceRadius)(direction);
  return {
    lat: round(lat, 6),
    lon: round(lon, 6),
    altitude: round(Math.hypot(...position) - frame.referenceRadius, 1),
    x: round(x, 2),
    y: round(y, 2),
  };
}
