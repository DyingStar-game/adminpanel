import { cross, directionOf, dot, latLonOf, normalize, type V } from '@dyingstar-admin/schemas';

/** Where the viewer looks at a body from: the point under the centre, and metres per pixel. */
export interface Camera {
  lat: number;
  lon: number;
  metresPerPixel: number;
  /** Turn of the view, in radians, once it leans; from afar north is up. */
  heading?: number;
}

export interface Viewport {
  width: number;
  height: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
  /** On the side facing the viewer. */
  front: boolean;
}

const POLE: V = [0, 1, 0];

/** The closest a viewer comes: a doorstep. */
export const MIN_METRES_PER_PIXEL = 0.12;
/** A map from afar, a model town from close: the camera leans between these two scales. */
const LEANS = { from: 12, to: 1.2, radians: (50 * Math.PI) / 180 };

/** Corners rather than fronts: how a model is best looked at. */
export const DEFAULT_HEADING = 0.5;

export const leanAt = (metresPerPixel: number) => {
  const t = clamp(Math.log(LEANS.from / metresPerPixel) / Math.log(LEANS.from / LEANS.to), 0, 1);
  return LEANS.radians * t * t * (3 - 2 * t);
};
/** The globe takes at least this share of the view's height: further out is the system's view. */
const SMALLEST_GLOBE = 0.42;

export const maxMetresPerPixel = (radius: number, view: Viewport) =>
  (2 * radius) / (Math.min(view.width, view.height) * SMALLEST_GLOBE);

/**
 * Orthographic view of a body, one projection from the whole globe down to a street: from close
 * it is a flat map (ADR 0035), and closer still it leans to the north, so that walls are seen. East and north follow the panel's planetary map (ADR 0018).
 */
export function createProjection(
  camera: Camera,
  view: Viewport,
  radius: number,
  lean = leanAt(camera.metresPerPixel),
) {
  const under = directionOf(camera.lat, camera.lon);
  const east = normalize(cross(POLE, under)) ?? ([1, 0, 0] as V);
  const pole = cross(under, east);
  const turn = ((camera.heading ?? DEFAULT_HEADING) * lean) / LEANS.radians;
  const ahead = addThree(pole, Math.cos(turn), east, -Math.sin(turn), under, 0);
  const right = addThree(east, Math.cos(turn), pole, Math.sin(turn), under, 0);
  const [cos, sin] = [Math.cos(lean), Math.sin(lean)];
  const north = addThree(ahead, cos, under, sin, east, 0);
  const center = addThree(under, cos, ahead, -sin, east, 0);
  const scale = radius / camera.metresPerPixel;
  const cx = view.width / 2;
  const cy = view.height / 2;

  return {
    /** Towards the viewer, then right and up on the screen; `center` is under it when flat. */
    center,
    east: right,
    north,
    lean,
    turn,
    /** What `north` measures at the middle of the screen: none when flat. */
    lift: sin,
    /** Radius of the globe, in pixels. */
    globe: scale,
    cx,
    cy,
    toScreen: (direction: V): ScreenPoint => ({
      x: cx + scale * dot(direction, right),
      y: cy - scale * (dot(direction, north) - sin),
      front: dot(direction, center) > 0,
    }),
    /** The point of the ground under a pixel; null beside the globe. */
    toGround: (x: number, y: number): { lat: number; lon: number } | null => {
      const u = (x - cx) / scale;
      const v = (cy - y) / scale + sin;
      const depth = 1 - u * u - v * v;
      if (depth < 0) return null;
      return latLonOf(addThree(right, u, north, v, center, Math.sqrt(depth)));
    },
  };
}
export type Projection = ReturnType<typeof createProjection>;

const addThree = (a: V, ka: number, b: V, kb: number, c: V, kc: number): V => [
  a[0] * ka + b[0] * kb + c[0] * kc,
  a[1] * ka + b[1] * kb + c[1] * kc,
  a[2] * ka + b[2] * kb + c[2] * kc,
];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
/** Close to a pole, east and north turn too fast to be read. */
const clampLat = (lat: number) => clamp(lat, -85, 85);
const wrapLon = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;

/** The camera after a drag of `dx`, `dy` pixels: the ground follows the pointer. */
export function pan(camera: Camera, view: Viewport, radius: number, dx: number, dy: number) {
  const to = createProjection(camera, view, radius).toGround(
    view.width / 2 - dx,
    view.height / 2 - dy,
  );
  return to ? { ...camera, lat: clampLat(to.lat), lon: wrapLon(to.lon) } : camera;
}

/** The camera after a zoom by `factor` (under 1: closer), the ground under the pointer kept. */
export function zoomAt(
  camera: Camera,
  view: Viewport,
  radius: number,
  factor: number,
  pointer: { x: number; y: number },
): Camera {
  const metresPerPixel = clamp(
    camera.metresPerPixel * factor,
    MIN_METRES_PER_PIXEL,
    maxMetresPerPixel(radius, view),
  );
  const under = createProjection(camera, view, radius).toGround(pointer.x, pointer.y);
  const next = { ...camera, metresPerPixel };
  if (!under) return next;
  const moved = createProjection(next, view, radius).toScreen(directionOf(under.lat, under.lon));
  return pan(next, view, radius, pointer.x - moved.x, pointer.y - moved.y);
}

/** The camera showing every point at once, with some room around. */
export function fit(points: readonly V[], view: Viewport, radius: number): Camera | null {
  const mean = normalize(
    points.reduce<V>((sum, p) => [sum[0] + p[0], sum[1] + p[1], sum[2] + p[2]], [0, 0, 0]),
  );
  if (!mean) return null;
  const { lat, lon } = latLonOf(mean);
  const flat = createProjection(
    { lat, lon, metresPerPixel: 1 },
    { width: 0, height: 0 },
    radius,
    0,
  );
  let half = { x: 1, y: 1 };
  for (const point of points) {
    const at = flat.toScreen(point);
    half = { x: Math.max(half.x, Math.abs(at.x)), y: Math.max(half.y, Math.abs(at.y)) };
  }
  return {
    lat: clampLat(lat),
    lon,
    metresPerPixel: clamp(
      Math.max((2 * half.x) / (view.width * 0.6), (2 * half.y) / (view.height * 0.6)),
      8,
      maxMetresPerPixel(radius, view),
    ),
  };
}

/** Between two cameras, `t` from 0 to 1: the scale by ratio, so the zoom feels steady. */
export function between(from: Camera, to: Camera, t: number): Camera {
  const ease = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
  const turn = wrapLon(to.lon - from.lon);
  const heading = from.heading ?? to.heading;
  return {
    ...(heading === undefined ? {} : { heading }),
    lat: from.lat + (to.lat - from.lat) * ease,
    lon: wrapLon(from.lon + turn * ease),
    metresPerPixel: from.metresPerPixel * (to.metresPerPixel / from.metresPerPixel) ** ease,
  };
}

/** A round length for the scale bar, 60 to 150 pixels wide. */
export function scaleBar(metresPerPixel: number): { metres: number; pixels: number } {
  const target = metresPerPixel * 150;
  const power = 10 ** Math.floor(Math.log10(target));
  const metres = ([5, 2, 1].find((m) => m * power <= target) ?? 1) * power;
  return { metres, pixels: metres / metresPerPixel };
}
