import { directionOf, latLonOf } from '@dyingstar-admin/schemas';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatDistance } from '@/lib/format';
import { announce, chosen, SOON_S } from '~/lib/events';
import { clockOf } from '~/lib/sky';
import { useGround } from '~/hooks/useGround';
import { usePicked } from '~/hooks/usePicked';
import { MineLevels } from './MineLevels';
import { onLevel } from '~/lib/levels';
import { useMachineMarks } from '~/hooks/useMachineMarks';
import { REACH_METRES, useTowns, type Nearby } from '~/hooks/useTowns';
import { useGameMapOf } from '~/hooks/useGameMap';
import { caveTown } from '~/village/caveTown';
import type { Eventful } from '~/hooks/useEvents';
import { useHeat } from '~/hooks/useHeat';
import { usePlacement } from '~/hooks/usePlacement';
import { useZoneSpots } from '~/hooks/useZoneSpots';
import { useLayer } from '~/hooks/useLayer';
import { useWeather } from '~/hooks/useWeather';
import { useColleagues, useNotes } from '~/hooks/useTeam';
import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import { sunDirection, type Body } from '~/lib/bodies';
import {
  between,
  createProjection,
  DEFAULT_HEADING,
  fit,
  leanAt,
  maxMetresPerPixel,
  pan,
  scaleBar,
  zoomAt,
  type Camera,
} from '~/lib/camera';
import { groundDistance, type Mark, type MarkKind } from '~/lib/marks';
import { subjectOf } from '~/lib/subjects';
import { levelAtZoom } from '~/lib/powers';
import { buildTerritories, villagesUnder } from '~/lib/territories';
import { SKIES } from '~/lib/weather';
import { joint, networkPaths } from '~/lib/paths';
import { buildTrips } from '~/lib/traffic';
import {
  drawBody,
  placesNear,
  hitAt,
  networkLines,
  type BodyScene,
  type Hit,
} from '~/map/drawBody';
import { drawSystem, type BodySpot } from '~/map/drawSystem';
import { markColor } from '~/map/palette';
import { colorOf, initials } from '~/lib/team';
import { type TeamOnMap } from '~/map/drawTeam';
import { useTeam, watching } from '~/stores/team';
import { useView } from '~/stores/view';

interface UniverseCanvasProps {
  bodies: Body[];
  body: Body | undefined;
  world: World;
  /** What waits on each body. */
  alerts: ReadonlyMap<string, number>;
  /** What the villages live through, when it is looked at. */
  eventful: Eventful | null;
  /** Whether the simulation runs: its life stops with it. */
  running: boolean;
  /** A place picked while an NPC is waiting for its destination. */
  onDestination: (mark: Mark) => void;
}

/** Closest view a journey ends at, when one goes to a thing. */
const ARRIVAL_METRES_PER_PIXEL = 40;
/** What is smaller than a village is gone to closer, until one sees it as it is. */
const CLOSER: Partial<Record<MarkKind, number>> = {
  npc: 0.35,
  player: 0.35,
  vehicle: 0.35,
  rock: 0.35,
  object: 0.6,
  mine: 1.2,
  depot: 1.2,
};
const JOURNEY_MS = 900;
/** Radians the view turns for a pixel of the right button. */
const TURN_PER_PIXEL = 0.006;
/** Simulated life needs no more; a gesture is drawn at the screen's rate. */
const LIFE_FRAME_MS = 33;
/** Scrolling out past the whole globe leaves for the system. */
const LEAVE_AT = 0.995;
const CLICK_SLOP = 4;

/** Vehicles and mines that no village draws with the rest of what stands around it. */
function parkedVehicles(marks: readonly Mark[], radius: number) {
  const villages = marks.filter((m) => m.kind === 'village');
  return marks.filter(
    (m) =>
      (m.kind === 'vehicle' || m.objectType === 'mine') &&
      !m.inside &&
      villages.every((v) => groundDistance(v.at, m.at, radius) > REACH_METRES.village),
  );
}

/**
 * The map: the system on its orbits, or a body from its globe to its streets, on one 2D canvas
 * (ADR 0035). It draws only while something moves; nothing is drawn in a hidden tab.
 */
export function UniverseCanvas({
  bodies,
  body,
  world,
  alerts,
  eventful,
  running,
  onDestination,
}: UniverseCanvasProps) {
  const { n, locale } = useNebulaText();
  const canvas = useRef<HTMLCanvasElement>(null);
  const { subject: subjectId, selection, life, target, sending } = useView();
  const pointing = useView((s) => !!(s.drawing ?? s.placing ?? s.noting ?? s.aiming));
  const { select, enterBody, leaveBody, arrived, pointAt } = useView.getState();
  const [hover, setHover] = useState<{ text: string; x: number; y: number } | null>(null);
  const [metresPerPixel, setMetresPerPixel] = useState(1000);
  const [near, setNear] = useState<readonly Nearby[]>([]);
  const subject = subjectOf(subjectId);
  const { marks, network, ways, hierarchy, communes } = world;
  const picked = usePicked(selection, world);
  // Looked at by a resource, only its goods move.
  const followed = useView((s) => (s.subject === 'economy' ? s.resource : undefined));
  const chosenLevel = useView((s) => s.level);
  // Follows the zoom without redoing the scene at each step of the wheel.
  const level =
    subjectId === 'territory'
      ? (chosenLevel ?? levelAtZoom(hierarchy.levels, metresPerPixel))
      : null;
  const territories = useMemo(
    () => (level ? buildTerritories(hierarchy, communes, marks, network, level) : []),
    [level, hierarchy, communes, marks, network],
  );
  const heat = useHeat(world);
  const zones = useZoneSpots(world, body?.radius ?? 0);
  const placed = usePlacement(world, body);
  const ghost = useMemo(
    () =>
      placed?.placing.at
        ? { at: placed.placing.at, facing: placed.facing, from: placed.from }
        : null,
    [placed],
  );
  const announced = useLayer(['events']) !== null ? eventful : null;
  const eventFamily = useView((s) => s.eventFamily);
  const events = useMemo(
    () =>
      announced &&
      announce(chosen(announced.events, eventFamily, announced.now + SOON_S), announced.now),
    [announced, eventFamily],
  );
  const people = useColleagues();
  const notes = useNotes(body?.id);
  const noting = useView((s) => s.noting?.at ?? null);
  const team = useMemo<TeamOnMap>(
    () => ({
      people: people.flatMap(({ user, name, look }) =>
        look && look.bodyId === body?.id
          ? [
              {
                user,
                initials: initials({ user, name }),
                color: colorOf(user),
                at: directionOf(look.lat, look.lon),
              },
            ]
          : [],
      ),
      notes: notes.map(({ id, lat, lon }) => ({ id, at: directionOf(lat, lon) })),
      noting,
    }),
    [people, notes, noting, body],
  );
  const ground = useGround(body);
  const floor = useView((s) => s.floor);
  const towns = useTowns(body?.id, near, floor);
  const { caves, servers } = useGameMapOf(body);
  const splitShown = useView((s) => s.splitShown);
  const hollows = useMemo(() => caves.map(caveTown), [caves]);
  const depths = useMemo(
    () => towns.reduce<number[]>((d, t) => (t.depths.length > d.length ? t.depths : d), []),
    [towns],
  );
  const machines = useMachineMarks(
    body?.id,
    useMemo(() => near.filter((p) => !p.field).map((p) => p.id), [near]),
  );
  const sky = useLayer(SKIES);
  const { data: over } = useWeather(body?.id, !!sky);
  const weather = useMemo(
    () =>
      over && sky
        ? {
            sky: over,
            shown: sky,
            names: over.systems.map((s) => ({
              at: directionOf(s.lat, s.lon),
              text: n(`weather.names.${s.kind}`),
              radius: s.radius,
              strong: s.kind === 'dust_storm',
            })),
          }
        : null,
    [over, sky, n],
  );
  // Heat and events are read on a still map.
  const lively = life && !heat && !announced;
  const moving = lively && running;
  // The wind blows whether the simulation runs or not.
  const windy = life && !!weather;

  const radius = body?.radius ?? 0;
  const paths = useMemo(
    () => networkPaths(network, marks, ways, radius),
    [network, marks, ways, radius],
  );

  const scene = useMemo<BodyScene | null>(() => {
    if (!body) return null;
    const byId = new Map(bodies.map((b) => [b.id, b]));
    const at = new Map(marks.map((m) => [m.id, m.at]));
    // Read with the place one stands over; the subject of objects has them all already.
    const rocks = towns.flatMap((town) =>
      town.rocks.flatMap((rock): Mark[] =>
        at.has(rock.id)
          ? []
          : [{ id: rock.id, kind: 'rock', objectType: 'miningrock', name: null, at: rock.at }],
      ),
    );
    const present = onLevel(marks, floor, depths, body.radius);
    return {
      radius: body.radius,
      color: body.color,
      sun: sunDirection(body, byId),
      // Rocks and machines are no marks of the world: they are there for who stands over them.
      marks: [...present, ...rocks, ...machines.filter((m) => !at.has(m.id))],
      someones: present.flatMap((m) =>
        m.kind === 'npc' || m.kind === 'player'
          ? [{ id: m.id, at: m.at, color: markColor(m), up: m.up ?? 0 }]
          : [],
      ),
      fields: marks.filter((m) => m.objectType === 'miningzone'),
      parked: parkedVehicles(marks, body.radius),
      shown: new Set([...subject.marks, ...(subject.also ?? [])]),
      territories,
      heat,
      events,
      ground,
      towns: [...towns, ...hollows],
      caves,
      servers: splitShown ? servers : [],
      weather,
      routes: networkLines(network, paths),
      routeStyle: subject.routes,
      trips: lively && network ? buildTrips(network, marks, body.radius, paths, followed) : [],
      crowd: lively,
      clock: clockOf(body, byId),
      streets: (network?.villages ?? []).flatMap((v) => {
        const place = at.get(v.id);
        return place
          ? [{ id: v.id, at: place, population: v.population, radius: v.radiusM ?? 1000 }]
          : [];
      }),
      zones,
      team,
      ghost,
      selection,
      hovered: null,
    };
  }, [
    bodies,
    body,
    marks,
    network,
    paths,
    subject,
    lively,
    selection,
    territories,
    followed,
    heat,
    events,
    ground,
    towns,
    caves,
    hollows,
    servers,
    splitShown,
    machines,
    weather,
    zones,
    team,
    ghost,
    floor,
    depths,
  ]);

  // What the drawing loop reads: kept in a ref, so a gesture never waits for React.
  const live = useRef({
    camera: null as Camera | null,
    cameraOf: null as string | null,
    system: { zoom: 1, x: 0, y: 0 },
    journey: null as { from: Camera; to: Camera; start: number } | null,
    hits: [] as Hit[],
    spots: [] as BodySpot[],
    hovered: null as string | null,
    size: { width: 1, height: 1 },
    clock: 0,
    breeze: 0,
    dirty: true,
  });
  const given = {
    scene,
    bodies,
    alerts,
    moving,
    windy,
    body,
    sending,
    onDestination,
    pointing,
  };
  const inputs = useRef(given);
  useEffect(() => {
    inputs.current = given;
    live.current.dirty = true;
  });
  // Ground arrives after the first look.
  useEffect(() => ground?.watch(() => (live.current.dirty = true)), [ground]);

  // The first look at a body: its villages if it has any, else the whole globe.
  useEffect(() => {
    const s = live.current;
    if (!body) {
      s.cameraOf = null;
      s.camera = null;
      return;
    }
    if (s.cameraOf === body.id || (world.loading && !world.failed)) return;
    const villages = marks.filter((m) => m.kind === 'village');
    const whole: Camera = {
      lat: 15,
      lon: 0,
      metresPerPixel: maxMetresPerPixel(body.radius, s.size) * 0.8,
    };
    const close = fit(
      (villages.length ? villages : marks).map((m) => m.at),
      s.size,
      body.radius,
    );
    s.cameraOf = body.id;
    s.camera = close ? { ...close, metresPerPixel: whole.metresPerPixel } : whole;
    if (close) s.journey = { from: s.camera, to: close, start: performance.now() };
    s.dirty = true;
  }, [body, marks, world.loading, world.failed]);

  // Where the rest of Nebula asks the camera to go.
  useEffect(() => {
    const s = live.current;
    if (!target || !body || !s.camera || s.cameraOf !== body.id) return;
    if (target !== 'everything' && 'at' in target) {
      const to = { ...latLonOf(target.at), metresPerPixel: target.metresPerPixel };
      s.journey = { from: s.camera, to, start: performance.now() };
      return arrived();
    }
    const all = target === 'everything';
    const id = all ? undefined : target.markId;
    const route = network?.routes.find((r) => r.id === id);
    const power = id ? hierarchy.get(id) : undefined;
    const ids = new Set<string | undefined>(
      route
        ? [route.fromVillageId, route.toVillageId]
        : power
          ? villagesUnder(hierarchy, communes, power.id)
          : [id],
    );
    const known = marks.filter((m) => (all ? subject.marks.includes(m.kind) : ids.has(m.id)));
    const wanted = known.length === 0 && picked?.id === id && picked ? [picked] : known;
    // A road may go a long way round: all of it is shown.
    const road = route && paths.get(joint(route.fromVillageId, route.toVillageId));
    const places = road ? road.points : wanted.map((m) => m.at);
    if (places.length === 0) return;
    const to = fit(places, s.size, body.radius);
    if (to) {
      const several = all || route || power;
      const close = several
        ? to.metresPerPixel
        : ((wanted[0] && CLOSER[wanted[0].kind]) ?? ARRIVAL_METRES_PER_PIXEL);
      s.journey = {
        from: s.camera,
        to: {
          ...to,
          metresPerPixel: all || power ? close : Math.min(s.camera.metresPerPixel, close),
        },
        start: performance.now(),
      };
    }
    arrived();
  }, [target, body, marks, picked, network, paths, hierarchy, communes, subject, arrived]);

  useEffect(() => {
    const element = canvas.current;
    const ctx = element?.getContext('2d');
    if (!element || !ctx) return;
    const s = live.current;
    let frame = 0;
    let last = performance.now();
    let shownScale = 0;
    let nearIds = '';

    const resize = () => {
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      s.size = { width: element.clientWidth || 1, height: element.clientHeight || 1 };
      element.width = Math.round(s.size.width * ratio);
      element.height = Math.round(s.size.height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      s.dirty = true;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const { scene, bodies, alerts, moving, windy, body } = inputs.current;
      const alive = (moving || windy) && !!body;
      if (!s.dirty && !s.journey && !(alive && now - last >= LIFE_FRAME_MS)) return;
      if (moving) s.clock += Math.min(0.1, (now - last) / 1000);
      if (windy) s.breeze += Math.min(0.1, (now - last) / 1000);
      last = now;
      s.dirty = false;
      if (s.journey) {
        const t = Math.min(1, (now - s.journey.start) / JOURNEY_MS);
        s.camera = between(s.journey.from, s.journey.to, t);
        if (t === 1) s.journey = null;
      }
      watching.camera = scene ? s.camera : null;
      if (scene && s.camera) {
        s.spots = [];
        const close = placesNear(scene, s.camera, s.size);
        if (close.map((v) => v.id).join() !== nearIds) {
          nearIds = close.map((v) => v.id).join();
          setNear(close);
        }
        s.hits = drawBody(
          ctx,
          s.size,
          s.camera,
          { ...scene, hovered: s.hovered },
          s.clock,
          s.breeze,
        );
        if (Math.abs(s.camera.metresPerPixel - shownScale) > shownScale * 0.01) {
          shownScale = s.camera.metresPerPixel;
          setMetresPerPixel(shownScale);
        }
      } else {
        s.hits = [];
        s.spots = drawSystem(ctx, s.size, s.system, { bodies, alerts, hovered: s.hovered });
      }
    };
    frame = requestAnimationFrame(draw);

    let drag: { x: number; y: number; moved: boolean; turns: boolean } | null = null;
    const at = (event: PointerEvent | WheelEvent) => {
      const box = element.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    };
    const bodyAt = (x: number, y: number) =>
      [...s.spots].reverse().find((p) => Math.hypot(p.x - x, p.y - y) < Math.max(p.r + 5, 12));

    const down = (event: PointerEvent) => {
      const turns = event.button === 2 && !!s.camera && leanAt(s.camera.metresPerPixel) > 0;
      if (event.button !== 0 && !turns) return;
      element.setPointerCapture(event.pointerId);
      drag = { ...at(event), moved: false, turns };
    };
    const move = (event: PointerEvent) => {
      const p = at(event);
      if (drag) {
        const dx = p.x - drag.x;
        const dy = p.y - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < CLICK_SLOP) return;
        drag = { ...drag, ...p, moved: true };
        useTeam.getState().follow(null);
        s.journey = null;
        const { body } = inputs.current;
        if (drag.turns && s.camera) {
          const heading = (s.camera.heading ?? DEFAULT_HEADING) + dx * TURN_PER_PIXEL;
          s.camera = { ...s.camera, heading };
        } else if (body && s.camera) s.camera = pan(s.camera, s.size, body.radius, dx, dy);
        else s.system = { ...s.system, x: s.system.x + dx, y: s.system.y + dy };
        s.dirty = true;
        setHover(null);
        return;
      }
      const hit = hitAt(s.hits, p.x, p.y);
      const spot = hit ? undefined : bodyAt(p.x, p.y);
      const id = hit
        ? hit.kind === 'cluster'
          ? hit.cluster.mark.id
          : hit.id
        : (spot?.body.id ?? null);
      const { sending, pointing } = inputs.current;
      element.style.cursor = pointing
        ? 'crosshair'
        : id
          ? 'pointer'
          : sending
            ? 'crosshair'
            : 'grab';
      if (id === s.hovered) return;
      s.hovered = id;
      s.dirty = true;
      setHover(hit?.kind === 'cluster' ? { text: describe(hit), x: hit.x, y: hit.y } : null);
    };
    const describe = (hit: Extract<Hit, { kind: 'cluster' }>) => {
      const { mark, members } = hit.cluster;
      const kind = n(`kinds.${mark.kind}`);
      return members.length > 1 ? `${kind} × ${members.length}` : `${mark.name ?? ''} ${kind}`;
    };
    const up = (event: PointerEvent) => {
      const click = drag && !drag.moved && !drag.turns;
      drag = null;
      if (!click) return;
      const p = at(event);
      const { body, sending, onDestination, pointing } = inputs.current;
      if (!body) {
        const spot = bodyAt(p.x, p.y);
        if (spot && !spot.body.star) enterBody(spot.body.id);
        return;
      }
      if (pointing && s.camera) {
        const under = createProjection(s.camera, s.size, body.radius).toGround(p.x, p.y);
        if (under) pointAt(directionOf(under.lat, under.lon));
        return;
      }
      const hit = hitAt(s.hits, p.x, p.y);
      if (!hit) return sending ? undefined : select(null);
      if (hit.kind !== 'cluster')
        return sending ? undefined : select({ kind: hit.kind, id: hit.id });
      const { mark, members } = hit.cluster;
      if (sending) return members.length === 1 ? onDestination(mark) : closer(members, body);
      if (members.length > 1 && s.camera && s.camera.metresPerPixel > 2) closer(members, body);
      else select({ kind: mark.kind, id: mark.id });
    };
    /** Opens a group of neighbours by coming closer, until they part. */
    const closer = (members: Mark[], body: Body) => {
      if (!s.camera) return;
      const to = fit(
        members.map((m) => m.at),
        s.size,
        body.radius,
      );
      if (!to) return;
      const metresPerPixel = Math.min(to.metresPerPixel, s.camera.metresPerPixel / 3);
      s.journey = { from: s.camera, to: { ...to, metresPerPixel }, start: performance.now() };
    };
    // The right button turns the view.
    const noMenu = (event: Event) => event.preventDefault();
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      useTeam.getState().follow(null);
      const p = at(event);
      const factor = Math.exp(Math.max(-60, Math.min(60, event.deltaY)) * 0.006);
      const { body } = inputs.current;
      s.journey = null;
      s.dirty = true;
      setHover(null);
      if (body && s.camera) {
        const widest = maxMetresPerPixel(body.radius, s.size);
        if (factor > 1 && s.camera.metresPerPixel >= widest * LEAVE_AT) return leaveBody();
        s.camera = zoomAt(s.camera, s.size, body.radius, factor, p);
        return;
      }
      const zoom = Math.max(1, Math.min(6, s.system.zoom / factor));
      const k = zoom / s.system.zoom;
      const cx = p.x - s.size.width / 2;
      const cy = p.y - s.size.height / 2;
      s.system = { zoom, x: cx - (cx - s.system.x) * k, y: cy - (cy - s.system.y) * k };
      const under = bodyAt(p.x, p.y);
      if (factor < 1 && zoom >= 3 && under && !under.body.star) {
        s.system = { zoom: 1, x: 0, y: 0 };
        enterBody(under.body.id);
      }
    };
    element.addEventListener('pointerdown', down);
    element.addEventListener('pointermove', move);
    element.addEventListener('contextmenu', noMenu);
    element.addEventListener('pointerup', up);
    element.addEventListener('wheel', wheel, { passive: false });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('contextmenu', noMenu);
      element.removeEventListener('pointerup', up);
      element.removeEventListener('wheel', wheel);
    };
  }, [n, select, enterBody, leaveBody, pointAt]);

  const keys = (event: React.KeyboardEvent) => {
    const s = live.current;
    if (!body || !s.camera) return;
    const step = 80;
    const way: Record<string, [number, number]> = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    const center = { x: s.size.width / 2, y: s.size.height / 2 };
    const go = way[event.key];
    if (go) s.camera = pan(s.camera, s.size, body.radius, ...go);
    else if (event.key === '+') s.camera = zoomAt(s.camera, s.size, body.radius, 0.7, center);
    else if (event.key === '-') s.camera = zoomAt(s.camera, s.size, body.radius, 1.4, center);
    else return;
    event.preventDefault();
    s.dirty = true;
  };

  const bar = scaleBar(metresPerPixel);
  return (
    <>
      <canvas
        ref={canvas}
        tabIndex={0}
        role="application"
        aria-label={body?.name ?? n('bar.system')}
        onKeyDown={keys}
        className="absolute inset-0 size-full touch-none outline-none"
      />
      {hover && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-md bg-popover px-2 py-1 text-xs shadow-md"
          style={{ left: hover.x, top: hover.y - 40 }}
        >
          {hover.text}
        </div>
      )}
      {depths.length > 0 && <MineLevels depths={depths} />}
      {body && (
        <div className="pointer-events-none absolute right-5 bottom-5 z-10 flex flex-col items-end gap-1 text-2xs text-fg-2">
          <span>{formatDistance(bar.metres, locale)}</span>
          <span className="h-1.5 border-x border-b border-fg-2" style={{ width: bar.pixels }} />
        </div>
      )}
    </>
  );
}
