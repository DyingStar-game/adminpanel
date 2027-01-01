import { directionOf, dot, type V } from '@dyingstar-admin/schemas';
import {
  createProjection,
  leanAt,
  type Camera,
  type Projection,
  type Viewport,
} from '~/lib/camera';
import { compareHealth, type Mark, type MarkKind, type Network } from '~/lib/marks';
import { joint, type Joined, type Paths } from '~/lib/paths';
import type { Clock } from '~/lib/sky';
import { passersBy, strollAt, tripAt, type Trip } from '~/lib/traffic';
import type { Territory } from '~/lib/territories';
import type { Selection } from '~/stores/view';
import { cluster, createLabelSpace, type Cluster, type Placed } from './cluster';
import { DAY, NIGHT, TWILIGHT } from './groundPainter';
import type { BodyGround } from './ground';
import { named, peopleOf, type Someone } from '~/village/people';
import { TownPainter } from '~/village/townPainter';
import type { Town } from '~/village/town';
import type { Heat } from '~/lib/heat';
import type { ZoneSpot } from '~/lib/zones';
import type { Cave } from '@dyingstar-admin/contracts/universesimulator';
import { drawCaves } from './drawCaves';
import { drawServers, type Server } from './drawServers';
import type { Announced } from '~/lib/events';
import { drawEvents } from './drawEvents';
import { HeatPainter } from './drawHeat';
import { WeatherPainter, type WeatherScene } from './drawWeather';
import { drawGhost, type Ghost } from './drawGhost';
import { drawTeam, type NoteHit, type TeamOnMap } from './drawTeam';
import { drawZones, type ZoneHit } from './drawZones';
import { INK, markColor, shade } from './palette';

export interface BodyScene {
  radius: number;
  color: string;
  sun: V | null;
  /** Its relief, where the game publishes it. */
  ground: BodyGround | null;
  marks: readonly Mark[];
  /** Kinds the subject puts forward. */
  shown: ReadonlySet<MarkKind>;
  /** Who holds the villages, at the level looked at; empty when the subject is not that. */
  territories: readonly Territory[];
  /** Where it is hot; the villages then step back. */
  heat: Heat | null;
  /** What happens in the villages, when it is looked at; they then step back too. */
  events: Announced | null;
  /** The sky over it, when it is looked at. */
  weather: WeatherScene | null;
  /** The villages seen as they are, from close. */
  towns: readonly Town[];
  routes: { id: string; path: Joined }[];
  routeStyle: 'plain' | 'strong' | null;
  trips: readonly Trip[];
  /** People in the streets of the villages one is close to. */
  crowd: boolean;
  /** The hour they live by. */
  clock: Clock;
  /** NPCs and players, where the game has them; indoors they show with the roofs off. */
  someones: readonly Someone[];
  /** Vehicles away from any village: nothing else would draw them up close. */
  parked: readonly { id: string; at: V }[];
  /** What is dug under the ground looked at. */
  caves: readonly Cave[];
  /** The game servers and what each simulates of it; none when it is not asked for. */
  servers: readonly Server[];
  /** Fields of rocks to mine. */
  fields: { id: string; at: V }[];
  /** Inhabitants of each simulated village, and how far its streets go. */
  streets: { id: string; at: V; population: number; radius: number }[];
  /** The zones of the laws, when they are looked at. */
  zones: readonly ZoneSpot[];
  /** The colleagues and their notes. */
  team: TeamOnMap;
  ghost: Ghost | null;
  selection: Selection | null;
  hovered: string | null;
}

export type Hit =
  | { kind: 'cluster'; cluster: Cluster; x: number; y: number; r: number }
  | { kind: 'power'; id: string; x: number; y: number; w: number }
  | ZoneHit
  | NoteHit
  /** `x, y, x, y…` on the screen. */
  | { kind: 'route'; id: string; line: number[] };

const GRID_DEGREES = [30, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001];
const MARGIN = 60;
const CLUSTER_GAP = 24;
/** Under events, room for their signs. */
const EVENTS_GAP = 60;
const MAX_LABELS = 60;
/** Mines and depots belong to a village: from further, they would only hide it. */
const PLACES_METRES_PER_PIXEL = 60;
const OF_A_VILLAGE: ReadonlySet<MarkKind> = new Set(['mine', 'depot']);
const PEOPLE: ReadonlySet<MarkKind> = new Set(['npc', 'player']);

/**
 * Whether a subject draws this kind: its own things at any distance, villages as landmarks, and
 * people up close whatever the subject, so that they can always be acted on.
 */
export const drawnOn = (kind: MarkKind, shown: ReadonlySet<MarkKind>, metresPerPixel: number) =>
  shown.has(kind) ||
  kind === 'village' ||
  (PEOPLE.has(kind) && metresPerPixel <= PLACES_METRES_PER_PIXEL);

/** Closer than this, rocks are seen themselves: a sign would hide them (metres per pixel). */
const ROCKS_METRES_PER_PIXEL = 3;
/** Closer than this, who and what moves is told by a pin above it, seen over the roofs too. */
const PINS_METRES_PER_PIXEL = 1.5;
const PINNED: ReadonlySet<MarkKind> = new Set(['npc', 'player', 'vehicle']);
const PIN_PIXELS = 24;
/** A pin stands on the head of whom it tells (metres). */
const PIN_FOOT = 1.9;
const WAKE_SECONDS = 0.9;
/** Closer than this, one sees the buildings of a village. */
export const TOWNS_METRES_PER_PIXEL = 9;
/** Closer than this, one sees people in the streets. */
const STREETS_METRES_PER_PIXEL = 14;

/** A village out of view still shows its outskirts, this far from its middle. */
const TOWN_REACH_METRES = 500;

const inView = (x: number, y: number, view: Viewport, margin = MARGIN) =>
  x > -margin && y > -margin && x < view.width + margin && y < view.height + margin;

export const networkLines = (network: Network | undefined, paths: Paths) =>
  (network?.routes ?? []).flatMap(({ id, fromVillageId, toVillageId }) => {
    const path = paths.get(joint(fromVillageId, toVillageId));
    return path ? [{ id, path }] : [];
  });

/** At most this many villages are seen at once, the closest to the middle first. */
const MOST_TOWNS = 4;
const MOST_PARKED = 12;

/** The villages and fields in view, once one is close enough to see what they are made of. */
export function placesNear(
  {
    streets,
    fields,
    parked = [],
    radius,
  }: Pick<BodyScene, 'streets' | 'fields' | 'radius'> & { parked?: BodyScene['parked'] },
  camera: Camera,
  view: Viewport,
): { id: string; at: V; field: boolean; alone?: boolean }[] {
  if (camera.metresPerPixel > TOWNS_METRES_PER_PIXEL) return [];
  const { toScreen } = createProjection(camera, view, radius);
  const closest = <T extends { at: V }>(places: readonly T[], most: number) =>
    places
      .map((place) => ({ place, ...toScreen(place.at) }))
      .filter((v) => v.front && inView(v.x, v.y, view, TOWN_REACH_METRES / camera.metresPerPixel))
      .map((v) => ({ ...v, away: Math.hypot(v.x - view.width / 2, v.y - view.height / 2) }))
      .sort((a, b) => a.away - b.away)
      .slice(0, most)
      .map((v) => v.place);
  return [
    ...closest(
      [
        ...streets.map(({ id, at }) => ({ id, at, field: false })),
        ...fields.map(({ id, at }) => ({ id, at, field: true })),
      ],
      MOST_TOWNS,
    ),
    // Counted apart: a car park never keeps a village from being drawn.
    ...closest(
      parked.map(({ id, at }) => ({ id, at, field: false, alone: true })),
      MOST_PARKED,
    ),
  ];
}

let painter: HeatPainter | undefined;
let townPainter: TownPainter | undefined;
let weatherPainter: WeatherPainter | undefined;

/**
 * Draws a body from `camera` at `seconds` of simulated life, under a wind blowing for `breeze`
 * seconds; answers what the pointer may touch.
 */
export function drawBody(
  ctx: CanvasRenderingContext2D,
  view: Viewport,
  camera: Camera,
  scene: BodyScene,
  seconds: number,
  breeze = 0,
): Hit[] {
  const projection = createProjection(camera, view, scene.radius);
  drawGlobe(ctx, view, projection, scene);
  drawGrid(ctx, view, camera, projection);
  drawTerritories(ctx, view, camera, projection, scene);
  if (scene.heat) {
    painter ??= new HeatPainter();
    painter.paint(ctx, view, camera, projection, scene.heat);
  }
  const routes = drawRoutes(ctx, view, projection, scene);
  if (scene.towns.length > 0 && camera.metresPerPixel < TOWNS_METRES_PER_PIXEL) {
    townPainter ??= new TownPainter();
    const ratio = ctx.getTransform().a;
    const { towns, sun, clock } = scene;
    const population = new Map(scene.streets.map((v) => [v.id, v.population]));
    const { metresPerPixel } = camera;
    const walks = scene.crowd && metresPerPixel < STREETS_METRES_PER_PIXEL;
    const people = (town: Town) => [
      ...(walks ? [peopleOf(town, population.get(town.id) ?? 0, clock, Date.now() / 1000)] : []),
      named(town, scene.radius, scene.someones),
    ];
    const image = townPainter.paint(view, metresPerPixel, projection, sun, towns, ratio, people);
    if (image) {
      ctx.globalAlpha = Math.min(1, 3 * (1 - camera.metresPerPixel / TOWNS_METRES_PER_PIXEL));
      ctx.drawImage(image, 0, 0, view.width, view.height);
      ctx.globalAlpha = 1;
    }
  }
  if (scene.weather) {
    weatherPainter ??= new WeatherPainter();
    const now = Date.now() / 1000;
    weatherPainter.paint(ctx, view, camera, projection, scene.weather, breeze, now, scene.radius);
  }
  const zones = drawZones(
    ctx,
    view,
    projection,
    scene.zones,
    camera.metresPerPixel,
    scene.radius,
    scene.selection?.id,
  );
  drawCaves(ctx, view, projection, scene.caves, camera.metresPerPixel);
  drawServers(ctx, projection, scene.servers, scene.radius, (s) => `${s.name} · ${s.players}`);
  drawStreets(ctx, view, camera, projection, scene, seconds);
  drawTrips(ctx, view, projection, scene, seconds);
  const marks = drawMarks(ctx, view, camera, projection, scene);
  const powers = drawPowerNames(ctx, view, projection, scene);
  if (scene.ghost) drawGhost(ctx, projection, scene.ghost, camera.metresPerPixel / scene.radius);
  const notes = drawTeam(ctx, view, projection, scene.team, scene.selection?.id);
  return [...notes, ...marks, ...powers, ...zones, ...routes];
}

function drawGlobe(
  ctx: CanvasRenderingContext2D,
  view: Viewport,
  projection: Projection,
  { radius, color, sun, ground }: BodyScene,
) {
  const { globe, cx, cy, center, east, north } = projection;
  ctx.fillStyle = INK.space;
  ctx.fillRect(0, 0, view.width, view.height);
  const day = shade(color, NIGHT + DAY);
  const night = shade(color, NIGHT);
  const half = Math.hypot(view.width, view.height) / 2;
  let fill: string | CanvasGradient = day;
  if (sun) {
    // Light along the ground from the lit side to the dark one, as far as the view goes.
    const sx = dot(sun, east);
    const sy = -dot(sun, north);
    const length = Math.hypot(sx, sy) || 1;
    const reach = Math.min(globe, half);
    const gradient = ctx.createLinearGradient(
      cx + (sx / length) * reach,
      cy + (sy / length) * reach,
      cx - (sx / length) * reach,
      cy - (sy / length) * reach,
    );
    const light = (height: number) => Math.min(1, Math.max(0, 0.5 + height * TWILIGHT));
    for (let i = 0; i <= 8; i++) {
      const along = ((1 - i / 4) * reach) / globe;
      const height =
        dot(sun, center) * Math.sqrt(Math.max(0, 1 - along * along)) + along * Math.hypot(sx, sy);
      gradient.addColorStop(i / 8, shade(color, NIGHT + DAY * light(height)));
    }
    fill = gradient;
  }
  const relief = ground?.image(view, projection, { sun, radius });
  if (globe > half * 1.02) {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, view.width, view.height);
    if (relief) ctx.drawImage(relief, 0, 0, view.width, view.height);
    return;
  }
  const air = ctx.createRadialGradient(cx, cy, globe * 0.98, cx, cy, globe * 1.06);
  air.addColorStop(0, shade(color, 0.5));
  air.addColorStop(1, 'rgba(8, 8, 15, 0)');
  ctx.fillStyle = air;
  ctx.beginPath();
  ctx.arc(cx, cy, globe * 1.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = night;
  ctx.beginPath();
  ctx.arc(cx, cy, globe, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.fill();
  if (relief) {
    ctx.save();
    ctx.clip();
    ctx.drawImage(relief, 0, 0, view.width, view.height);
    ctx.restore();
  }
}

/** Parallels and meridians, closer together as one comes closer: the ground is seen moving. */
function drawGrid(
  ctx: CanvasRenderingContext2D,
  view: Viewport,
  camera: Camera,
  projection: Projection,
) {
  const metresPerDegree = (projection.globe * camera.metresPerPixel * Math.PI) / 180;
  const step =
    [...GRID_DEGREES].reverse().find((d) => (d * metresPerDegree) / camera.metresPerPixel > 90) ??
    30;
  const spanX = view.width / projection.globe / 2;
  const spanY = view.height / projection.globe / 2;
  const reach = (Math.asin(Math.min(1, Math.hypot(spanX, spanY))) * 180) / Math.PI + step;
  const lat0 = Math.max(-90, camera.lat - reach);
  const lat1 = Math.min(90, camera.lat + reach);
  const widest = Math.max(
    0.05,
    Math.cos((Math.max(Math.abs(lat0), Math.abs(lat1)) * Math.PI) / 180),
  );
  const lonReach = Math.min(180, reach / widest);
  ctx.strokeStyle = 'rgba(255, 240, 225, 0.07)';
  ctx.lineWidth = 1;
  const line = (at: (t: number) => V, steps: number) => {
    let pen = false;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const p = projection.toScreen(at(i / steps));
      if (!p.front) {
        pen = false;
        continue;
      }
      if (pen) ctx.lineTo(p.x, p.y);
      else ctx.moveTo(p.x, p.y);
      pen = true;
    }
    ctx.stroke();
  };
  const steps = reach > 20 ? 64 : 16;
  for (let lat = Math.ceil(lat0 / step) * step; lat <= lat1; lat += step) {
    line((t) => directionOf(lat, camera.lon - lonReach + 2 * lonReach * t), steps);
  }
  for (
    let lon = Math.ceil((camera.lon - lonReach) / step) * step;
    lon <= camera.lon + lonReach;
    lon += step
  ) {
    line((t) => directionOf(lat0 + (lat1 - lat0) * t, lon), steps);
  }
}

/** How far a village's ground is painted; no border is written anywhere, this is a drawing. */
const TERRITORY_REACH = 5000;
const TERRITORY_PIXELS = 17;

/**
 * One stroke per power, through all it holds: its patches melt into one shape of an even tint.
 * A dot is a line that goes nowhere, with round ends.
 */
function drawTerritories(
  ctx: CanvasRenderingContext2D,
  view: Viewport,
  camera: Camera,
  { toScreen }: Projection,
  { territories, selection, hovered }: BodyScene,
) {
  if (territories.length === 0) return;
  const r = Math.max(TERRITORY_PIXELS, TERRITORY_REACH / camera.metresPerPixel);
  // From close it fills the screen: it then steps back behind the streets.
  const strength = Math.max(0.1, Math.min(1, 90 / r));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const { power, color, villages, roads } of territories) {
    ctx.beginPath();
    let seen = false;
    for (const [from, to] of [...villages.map((v) => [v.at, v.at] as const), ...roads]) {
      const a = toScreen(from);
      const b = toScreen(to);
      if (!a.front || !b.front) continue;
      if (!inView(a.x, a.y, view, r) && !inView(b.x, b.y, view, r)) continue;
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x + 0.01, b.y);
      seen = true;
    }
    if (!seen) continue;
    const picked = selection?.id === power.id || hovered === power.id;
    ctx.strokeStyle = color;
    ctx.globalAlpha = strength * (picked ? 0.4 : 0.22);
    ctx.lineWidth = r * 2;
    ctx.stroke();
    ctx.lineWidth = r * 1.7;
    ctx.globalAlpha = strength * (picked ? 0.25 : 0.12);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Between a power's name and the village it is written against, in pixels. */
const NAME_GAP = 36;
/** Places tried for a name before leaving it out. */
const NAME_TRIES = 12;

/** The name of a power beside what it holds, as on a political map: the largest first. */
function drawPowerNames(
  ctx: CanvasRenderingContext2D,
  view: Viewport,
  { toScreen }: Projection,
  { territories, selection, hovered }: BodyScene,
): Hit[] {
  const room = createLabelSpace();
  const hits: Hit[] = [];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  // A power of one village bears the village's name most of the time: said once is enough.
  const named = territories.filter((t) => t.villages.length > 1);
  for (const { power, color, villages } of named.sort(
    (a, b) => b.villages.length - a.villages.length,
  )) {
    const places = villages.map((v) => toScreen(v.at)).filter((p) => p.front);
    const shown = places.filter((p) => inView(p.x, p.y, view, 0));
    if (shown.length === 0) continue;
    const middle = {
      x: shown.reduce((sum, p) => sum + p.x, 0) / shown.length,
      y: shown.reduce((sum, p) => sum + p.y, 0) / shown.length,
    };
    const size = Math.min(26, 14 + 2 * Math.log2(villages.length));
    ctx.font = `600 ${size}px Poppins, sans-serif`;
    const w = ctx.measureText(power.name).width;
    // Against one of its villages, the most central one that has room: names of signs go right.
    const away = (p: { x: number; y: number }) => Math.hypot(p.x - middle.x, p.y - middle.y);
    const at = shown
      .sort((a, b) => away(a) - away(b))
      .slice(0, NAME_TRIES)
      .map((p) => ({ x: p.x - w / 2 - NAME_GAP, y: p.y }))
      .find((p) => p.x > w / 2 && room(p.x - w / 2, p.y - size / 2, w, size));
    if (!at) continue;
    const picked = selection?.id === power.id || hovered === power.id;
    ctx.strokeStyle = INK.halo;
    ctx.lineWidth = 5;
    ctx.strokeText(power.name, at.x, at.y);
    ctx.fillStyle = picked ? INK.gold : color;
    ctx.fillText(power.name, at.x, at.y);
    hits.push({ kind: 'power', id: power.id, x: at.x, y: at.y, w });
  }
  return hits;
}

function drawRoutes(
  ctx: CanvasRenderingContext2D,
  view: Viewport,
  projection: Projection,
  { routes, routeStyle, selection, hovered }: BodyScene,
): Hit[] {
  if (!routeStyle) return [];
  const hits: Hit[] = [];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const route of routes) {
    const line = onScreen(route.path.points, view, projection);
    if (!line) continue;
    const picked = selection?.id === route.id || hovered === route.id;
    ctx.strokeStyle = picked
      ? INK.gold
      : routeStyle === 'strong'
        ? 'rgba(233, 220, 201, 0.5)'
        : 'rgba(233, 220, 201, 0.24)';
    ctx.lineWidth = picked ? 3 : routeStyle === 'strong' ? 2 : 1.5;
    ctx.setLineDash(route.path.road === false ? NO_ROAD : []);
    ctx.beginPath();
    for (let i = 0; i < line.length; i += 2) ctx.lineTo(line[i] ?? 0, line[i + 1] ?? 0);
    ctx.stroke();
    hits.push({ kind: 'route', id: route.id, line });
  }
  ctx.setLineDash([]);
  return hits;
}

/** Dashes of a link no road of the game follows. */
const NO_ROAD = [3, 7];
/** Bends closer than this on the screen are not seen. */
const BEND_PIXELS = 2;

/** A line as it is on the screen; null when it is out of view, or partly behind the globe. */
function onScreen(points: readonly V[], view: Viewport, { toScreen }: Projection): number[] | null {
  const line: number[] = [];
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [i, point] of points.entries()) {
    const { x, y, front } = toScreen(point);
    if (!front) return null;
    const [lastX = Infinity, lastY = Infinity] = line.slice(-2);
    if (i < points.length - 1 && Math.hypot(x - lastX, y - lastY) < BEND_PIXELS) continue;
    line.push(x, y);
    [left, top] = [Math.min(left, x), Math.min(top, y)];
    [right, bottom] = [Math.max(right, x), Math.max(bottom, y)];
  }
  return right < 0 || bottom < 0 || left > view.width || top > view.height ? null : line;
}

/** Villages from close: their ground, and people in the streets. */
function drawStreets(
  ctx: CanvasRenderingContext2D,
  view: Viewport,
  camera: Camera,
  { toScreen }: Projection,
  { streets, crowd, towns }: BodyScene,
  seconds: number,
) {
  if (camera.metresPerPixel > STREETS_METRES_PER_PIXEL * 6) return;
  const walked = crowd && camera.metresPerPixel < STREETS_METRES_PER_PIXEL;
  for (const village of streets) {
    const p = toScreen(village.at);
    const r = village.radius / camera.metresPerPixel;
    if (!p.front || !inView(p.x, p.y, view, r)) continue;
    ctx.fillStyle = 'rgba(255, 236, 214, 0.05)';
    ctx.strokeStyle = 'rgba(255, 236, 214, 0.22)';
    // Its circle and its dots stand for it until its streets are seen.
    if (towns.some((t) => t.id === village.id && t.village)) continue;
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    if (!walked) continue;
    ctx.fillStyle = INK.crowd;
    const size = camera.metresPerPixel < 4 ? 3 : 2;
    for (let i = 0; i < passersBy(village.population); i++) {
      const at = strollAt(village.id, i, village.radius * 0.4, seconds);
      const x = p.x + at.east / camera.metresPerPixel;
      const y = p.y - at.north / camera.metresPerPixel;
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
    }
  }
}

function drawTrips(
  ctx: CanvasRenderingContext2D,
  view: Viewport,
  { toScreen }: Projection,
  { trips, routeStyle }: BodyScene,
  seconds: number,
) {
  if (!routeStyle) return;
  for (const trip of trips) {
    const p = toScreen(tripAt(trip, seconds));
    if (!p.front || !inView(p.x, p.y, view, 0)) continue;
    const goods = trip.kind !== 'trade';
    const r = (goods ? 3.4 : 2) * (routeStyle === 'strong' ? 1.2 : 1);
    // Its wake tells which way it goes.
    const wake = toScreen(tripAt(trip, seconds - WAKE_SECONDS));
    ctx.strokeStyle = INK[trip.kind];
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = r;
    ctx.beginPath();
    ctx.moveTo(wake.x, wake.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.fillStyle = INK[trip.kind];
    ctx.globalAlpha = goods ? 1 : 0.85;
    ctx.beginPath();
    if (goods) {
      // A load: a small lozenge, never mistaken for a person.
      ctx.moveTo(p.x, p.y - r - 1);
      ctx.lineTo(p.x + r + 1, p.y);
      ctx.lineTo(p.x, p.y + r + 1);
      ctx.lineTo(p.x - r - 1, p.y);
      ctx.closePath();
    } else ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

const SIZE: Record<MarkKind, number> = {
  village: 6,
  npc: 4.5,
  player: 5.5,
  vehicle: 5,
  depot: 3.5,
  mine: 5,
  herd: 6,
  storm: 6,
  lava: 6,
  discovery: 5,
  station: 6,
  rock: 3,
  object: 3,
};

function sign(ctx: CanvasRenderingContext2D, kind: MarkKind, x: number, y: number, r: number) {
  ctx.beginPath();
  if (kind === 'depot' || kind === 'object' || kind === 'station') {
    ctx.rect(x - r, y - r, r * 2, r * 2);
  } else if (kind === 'mine') {
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y + r * 0.8);
    ctx.lineTo(x - r, y + r * 0.8);
    ctx.closePath();
  } else if (kind === 'lava') {
    // A drop.
    ctx.moveTo(x, y - r * 1.3);
    ctx.quadraticCurveTo(x + r * 1.4, y + r, x, y + r);
    ctx.quadraticCurveTo(x - r * 1.4, y + r, x, y - r * 1.3);
    ctx.closePath();
  } else if (kind === 'discovery') {
    ctx.moveTo(x, y - r * 1.2);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r * 1.2);
    ctx.lineTo(x - r, y);
    ctx.closePath();
  } else if (kind === 'vehicle') {
    ctx.moveTo(x, y - r * 1.2);
    ctx.lineTo(x + r, y + r);
    ctx.lineTo(x, y + r * 0.5);
    ctx.lineTo(x - r, y + r);
    ctx.closePath();
  } else if (kind === 'storm') {
    for (const k of [1, 0.6, 0.25]) {
      ctx.moveTo(x + r * k, y);
      ctx.arc(x, y, r * k, 0, Math.PI * 1.6);
    }
    return 'line' as const;
  } else ctx.arc(x, y, r, 0, Math.PI * 2);
  return 'fill' as const;
}

/** Villages of several powers under one sign: each colour takes its share of it. */
export function shares(members: readonly Mark[], colorOf: (mark: Mark) => string) {
  const count = new Map<string, number>();
  for (const mark of members) count.set(colorOf(mark), (count.get(colorOf(mark)) ?? 0) + 1);
  return [...count]
    .sort((a, b) => b[1] - a[1])
    .map(([color, n]) => ({ color, share: n / members.length }));
}

function drawShares(
  ctx: CanvasRenderingContext2D,
  { x, y, members }: Cluster,
  r: number,
  colorOf: (mark: Mark) => string,
) {
  if (members.length < 2) return;
  const parts = shares(members, colorOf);
  if (parts.length < 2) return;
  let from = -Math.PI / 2;
  for (const { color, share } of parts) {
    const to = from + share * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, r, from, to);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    from = to;
  }
}

function drawMarks(
  ctx: CanvasRenderingContext2D,
  view: Viewport,
  camera: Camera,
  { toScreen }: Projection,
  { marks, shown, selection, hovered, territories, heat, events }: BodyScene,
): Hit[] {
  // On the political map a village wears the colour of who holds it, not of its stocks.
  const held = new Map(territories.flatMap((t) => t.villages.map((v) => [v.id, t.color])));
  // Something else is read over the villages: they are only where it stands.
  const quiet = !!heat || !!events;
  const political = territories.length > 0 && !events;
  const colorOf = (mark: Mark) =>
    mark.kind !== 'village' || (!political && !quiet)
      ? markColor(mark)
      : quiet
        ? INK.text
        : (held.get(mark.id) ?? INK.faint);
  const placed: Placed[] = [];
  const far = shown.has('village') && camera.metresPerPixel > PLACES_METRES_PER_PIXEL;
  for (const mark of marks) {
    if (far && OF_A_VILLAGE.has(mark.kind) && mark.id !== selection?.id) continue;
    const seen =
      drawnOn(mark.kind, shown, camera.metresPerPixel) ||
      (!!mark.machine && camera.metresPerPixel <= PLACES_METRES_PER_PIXEL);
    if (!seen && mark.id !== selection?.id) continue;
    const p = toScreen(mark.at);
    if (p.front && inView(p.x, p.y, view)) placed.push({ mark, x: p.x, y: p.y });
  }
  // The picked one keeps its own sign, then the worst villages, then the ones that have a name.
  const rank = ({ mark }: Placed) => (mark.id === selection?.id ? -1 : mark.name ? 0 : 1);
  placed.sort(
    (a, b) => rank(a) - rank(b) || compareHealth(a.mark.health ?? 'none', b.mark.health ?? 'none'),
  );
  const clusters = cluster(placed, events ? EVENTS_GAP : CLUSTER_GAP);
  const hits: Hit[] = [];
  // The subject's things over the landmarks, villages over what belongs to them.
  const height = ({ mark }: Placed) =>
    (shown.has(mark.kind) ? 2 : 0) + (OF_A_VILLAGE.has(mark.kind) ? 0 : 1);
  const drawn = [...clusters].sort((a, b) => height(a) - height(b));
  for (const c of drawn) {
    const forward = shown.has(c.mark.kind) || c.mark.id === selection?.id || !!c.mark.machine;
    const picked = c.mark.id === selection?.id;
    const count = c.members.length;
    const r =
      (SIZE[c.mark.kind] + (count > 1 && !quiet ? Math.min(8, 1.6 * Math.log2(count)) : 0)) *
      (quiet ? 0.5 : forward ? 1 : 0.6);
    const color = colorOf(c.mark);
    ctx.globalAlpha = forward ? 1 : 0.45;
    const itself = c.mark.kind === 'rock' && camera.metresPerPixel < ROCKS_METRES_PER_PIXEL;
    const pinned = PINNED.has(c.mark.kind) && camera.metresPerPixel < PINS_METRES_PER_PIXEL;
    if (pinned) {
      const height = (c.mark.up ?? 0) + PIN_FOOT;
      c.y -= (height * Math.sin(leanAt(camera.metresPerPixel))) / camera.metresPerPixel;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(c.x, c.y - PIN_PIXELS);
      ctx.stroke();
    }
    // Everything about it, its name included, is then at the head of the pin.
    if (pinned) c.y -= PIN_PIXELS;
    const style = itself ? null : sign(ctx, c.mark.kind, c.x, c.y, r);
    if (!style) {
      // Nothing over it: the thing itself is there.
    } else if (style === 'line') {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else {
      ctx.strokeStyle = INK.halo;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.fill();
      if (political && c.mark.kind === 'village') drawShares(ctx, c, r, colorOf);
    }
    if (picked || hovered === c.mark.id) {
      ctx.strokeStyle = picked ? INK.gold : INK.text;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Whatever is drawn can be picked, faint or not.
    hits.push({ kind: 'cluster', cluster: c, x: c.x, y: c.y, r: Math.max(10, r + 4) });
    const over = events && c.mark.kind === 'village' ? drawEvents(ctx, c, events) : null;
    if (over) hits.push({ kind: 'cluster', cluster: c, ...over });
  }

  const room = createLabelSpace();
  // A sign is never written over either.
  for (const c of clusters) if (shown.has(c.mark.kind)) room(c.x - 7, c.y - 7, 14, 14);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  let written = 0;
  for (const c of clusters) {
    if (written >= MAX_LABELS) break;
    const picked = c.mark.id === selection?.id;
    const forward = shown.has(c.mark.kind) || picked;
    const alone = c.members.length === 1;
    // Heat already says how many: only what stands alone is named.
    if (quiet && !alone && !picked) continue;
    // From far, only what needs someone is named.
    const urgent = !political && !quiet && (c.mark.health === 'empty' || c.mark.health === 'below');
    if (!forward && camera.metresPerPixel > 60) continue;
    if (alone && !c.mark.name) continue;
    // Rocks seen as they are count themselves.
    if (c.mark.kind === 'rock' && camera.metresPerPixel < ROCKS_METRES_PER_PIXEL) continue;
    if (alone && c.mark.kind === 'object' && camera.metresPerPixel > 4 && !picked) continue;
    const text = alone
      ? (c.mark.name ?? '')
      : `${(urgent || picked) && c.mark.name ? `${c.mark.name} +${c.members.length - 1}` : c.members.length}`;
    ctx.font = `${picked || urgent ? 600 : 400} 12px Poppins, sans-serif`;
    const w = ctx.measureText(text).width;
    const x = c.x + 12 + (alone ? 0 : 3);
    if (!room(x - 2, c.y - 8, w + 4, 16) && !picked) continue;
    ctx.strokeStyle = INK.halo;
    ctx.lineWidth = 3.5;
    ctx.strokeText(text, x, c.y);
    ctx.fillStyle = picked ? INK.gold : forward ? INK.text : INK.faint;
    ctx.fillText(text, x, c.y);
    written++;
  }
  return hits;
}

/** What is under the pointer: a sign first, then a route within a few pixels. */
export function hitAt(hits: readonly Hit[], x: number, y: number): Hit | null {
  let best: { hit: Hit; distance: number } | null = null;
  for (const hit of hits) {
    const distance =
      hit.kind === 'cluster' || hit.kind === 'note'
        ? Math.hypot(hit.x - x, hit.y - y) - hit.r
        : hit.kind === 'power'
          ? Math.max(Math.abs(hit.x - x) - hit.w / 2, Math.abs(hit.y - y) - 14)
          : hit.kind === 'zone'
            ? // Under the marks, over the roads; the smallest of those the point is in.
              Math.hypot(hit.x - x, hit.y - y) > hit.r
              ? Infinity
              : 1 + hit.r / 1e4
            : 1000 + toLine(hit.line, x, y);
    const reach = hit.kind === 'route' ? 1006 : hit.kind === 'zone' ? 1000 : 0;
    if (distance <= reach && (!best || distance < best.distance)) best = { hit, distance };
  }
  return best?.hit ?? null;
}

function toLine(line: readonly number[], x: number, y: number) {
  let best = Infinity;
  for (let i = 0; i + 3 < line.length; i += 2) {
    const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = line.slice(i, i + 4);
    best = Math.min(best, toSegment(x1, y1, x2, y2, x, y));
  }
  return best;
}

function toSegment(x1: number, y1: number, x2: number, y2: number, x: number, y: number) {
  const length = (x2 - x1) ** 2 + (y2 - y1) ** 2;
  const t = length
    ? Math.min(1, Math.max(0, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / length))
    : 0;
  return Math.hypot(x - (x1 + t * (x2 - x1)), y - (y1 + t * (y2 - y1)));
}
