/**
 * The shapes of the game's buildings and the streets of its villages, read from its own scenes.
 *
 * Most buildings of the game are assembled from plain solids (CSG); those are taken as they are,
 * openings aside. A model (glb) becomes a few stacked boxes that follow its outline.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { game, keep } from './game.mjs';

const STRUCTURES = 'scenes/_universe/structures';
const FOLDERS = ['buildings', 'industrial', 'megastructures'].map((d) => `${STRUCTURES}/${d}`);
const LAYOUTS = ['villages', 'cities'].map((d) => `${STRUCTURES}/urban/${d}`);
/** What stands in the streets: smaller, so drawn finer. */
const PROPS = [
  'scenes/_universe/vehicles/ground',
  'scenes/_universe/props/containers',
  'scenes/_universe/props/handling',
];
/** Smaller than this in every direction (metres): not seen from above. */
const SMALLEST = { building: 1.2, prop: 0.3, furniture: 0.35 };
/** What the game puts in each home, seen with its roof off. */
const FURNITURE = `${STRUCTURES}/buildings/apartment_interior.tscn`;
/** Parts kept of one modelled building, the largest first. */
const MOST_PARTS = 28;
const MAX_DEPTH = 5;

// --- Transforms: 3 columns of the basis, then the origin -------------------------------------
const ONE = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
const apply = (m, [x, y, z]) =>
  [0, 1, 2].map((i) => m[i] * x + m[3 + i] * y + m[6 + i] * z + m[9 + i]);
const turn = (m, v) => apply([...m.slice(0, 9), 0, 0, 0], v);
const multiply = (a, b) => [
  ...turn(a, b.slice(0, 3)),
  ...turn(a, b.slice(3, 6)),
  ...turn(a, b.slice(6, 9)),
  ...apply(a, b.slice(9)),
];
const scaled = (m, [x, y, z]) =>
  m.map((v, i) => (i < 3 ? v * x : i < 6 ? v * y : i < 9 ? v * z : v));
const moved = (m, v) => [...m.slice(0, 9), ...apply(m, v)];
const numbers = (text) => (text?.match(/-?\d[\d.]*(?:e[-+]?\d+)?/g) ?? []).map(Number);
/** `Transform3D(...)` lists the basis row by row. */
const transformOf = (text) => {
  if (!text) return ONE;
  const [a, b, c, d, e, f, g, h, i, x, y, z] = numbers(text.replace('Transform3D', ''));
  return [a, d, g, b, e, h, c, f, i, x, y, z];
};
const vector = (text, fallback) => (text ? numbers(text.replace(/Vector[23]/, '')) : fallback);
const quaternion = ([x, y, z, w]) => [
  1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w),
  2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w),
  2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y),
  0, 0, 0,
]; // prettier-ignore

// --- Scenes ----------------------------------------------------------------------------------
const local = (path) => path.replace(/^res:\/\//, '');
const parsed = new Map();

/** The sections of a scene file: its resources, and its nodes in order. */
function parse(path) {
  const known = parsed.get(path);
  if (known) return known;
  const scene = { ext: new Map(), sub: new Map(), nodes: [] };
  parsed.set(path, scene);
  if (!existsSync(join(game, path))) return scene;
  let current = null;
  let open = null;
  for (const line of readFileSync(join(game, path), 'utf8').split('\n')) {
    if (open) {
      current.props[open] += `\n${line}`;
      if (/^[})\]]/.test(line) || /[})\]]$/.test(line)) open = null;
      continue;
    }
    const head = /^\[(\w+) (.*)\]$/.exec(line);
    if (head) {
      const attribute = (name) => new RegExp(`(?:^| )${name}="([^"]*)"`).exec(head[2])?.[1];
      current = {
        name: attribute('name'),
        type: attribute('type'),
        parent: attribute('parent'),
        path: attribute('path'),
        instance: /instance=ExtResource\("([^"]*)"\)/.exec(head[2])?.[1],
        props: {},
      };
      if (head[1] === 'ext_resource') scene.ext.set(attribute('id'), local(current.path ?? ''));
      else if (head[1] === 'sub_resource') scene.sub.set(attribute('id'), current);
      else if (head[1] === 'node') scene.nodes.push(current);
      continue;
    }
    const prop = /^([\w/]+) = (.*)$/.exec(line);
    if (!prop || !current) continue;
    current.props[prop[1]] = prop[2];
    if (/^(\{|\[)$/.test(prop[2])) open = prop[1];
  }
  return scene;
}

/** Every node with its place in the scene; `null` for what is hidden, and all under it. */
function placed(scene) {
  const at = new Map();
  return scene.nodes.map((node) => {
    const own = transformOf(node.props.transform);
    const above =
      node.parent === undefined
        ? ONE
        : node.parent === '.'
          ? (at.get('.') ?? ONE)
          : at.get(node.parent);
    const path =
      node.parent === undefined
        ? '.'
        : node.parent === '.'
          ? node.name
          : `${node.parent}/${node.name}`;
    // The root's own place is given by who instances the scene.
    const matrix =
      node.parent === undefined
        ? ONE
        : above === null || node.props.visible === 'false'
          ? null
          : multiply(above ?? ONE, own);
    at.set(path, matrix);
    return { node, path, matrix };
  });
}

// --- Colours ---------------------------------------------------------------------------------
const tones = [];
const toneOf = (color) => {
  const hex = `#${color
    .map((c) =>
      Math.round(Math.min(1, c) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
  const known = tones.indexOf(hex);
  return known >= 0 ? known : tones.push(hex) - 1;
};
const GREY = [0.56, 0.57, 0.58];
function materialTone(scene, text) {
  const file = scene.ext.get(/ExtResource\("([^"]*)"\)/.exec(text ?? '')?.[1]);
  const inner = scene.sub.get(/SubResource\("([^"]*)"\)/.exec(text ?? '')?.[1]);
  let color = inner?.props.albedo_color;
  if (file && existsSync(join(game, file))) {
    color = /albedo_color = (Color\([^)]*\))/.exec(readFileSync(join(game, file), 'latin1'))?.[1];
  }
  const rgb = numbers(color).slice(0, 3);
  return toneOf(rgb.length === 3 ? rgb : GREY);
}

// --- Solids ----------------------------------------------------------------------------------
const SHAPES = ['box', 'cylinder', 'cone', 'gable'];
const solid = (shape, tone, matrix) => ({ shape: SHAPES.indexOf(shape), tone, matrix });
const lengthOf = (m, i) => Math.hypot(m[i * 3], m[i * 3 + 1], m[i * 3 + 2]);
const largest = ({ matrix }) => Math.max(...[0, 1, 2].map((i) => lengthOf(matrix, i)));
const volume = ({ matrix }) => [0, 1, 2].reduce((v, i) => v * lengthOf(matrix, i), 1);

function csg(scene, { type, props }, matrix) {
  const tone = materialTone(scene, props.material);
  if (type === 'CSGBox3D')
    return [solid('box', tone, scaled(matrix, vector(props.size, [1, 1, 1])))];
  if (type === 'CSGCylinder3D') {
    const width = 2 * Number(props.radius ?? 0.5);
    const size = [width, Number(props.height ?? 2), width];
    return [solid(props.cone === 'true' ? 'cone' : 'cylinder', tone, scaled(matrix, size))];
  }
  if (type !== 'CSGPolygon3D') return [];
  const flat = numbers(props.polygon?.replace('PackedVector2Array', ''));
  const xs = flat.filter((_, i) => i % 2 === 0);
  const ys = flat.filter((_, i) => i % 2 === 1);
  if (xs.length < 3) return [];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const depth = Number(props.depth ?? 1);
  // Drawn towards -z from the node.
  const middle = moved(matrix, [(x0 + x1) / 2, (y0 + y1) / 2, -depth / 2]);
  return [
    solid(xs.length === 3 ? 'gable' : 'box', tone, scaled(middle, [x1 - x0, y1 - y0, depth])),
  ];
}

function primitive(scene, { props }, matrix) {
  const mesh = scene.sub.get(/SubResource\("([^"]*)"\)/.exec(props.mesh ?? '')?.[1]);
  const tone = materialTone(scene, props['surface_material_override/0'] ?? mesh?.props.material);
  if (mesh?.type === 'BoxMesh')
    return [solid('box', tone, scaled(matrix, vector(mesh.props.size, [1, 1, 1])))];
  if (mesh?.type !== 'CylinderMesh') return [];
  const width =
    2 * Math.max(Number(mesh.props.bottom_radius ?? 0.5), Number(mesh.props.top_radius ?? 0.5));
  const shape = mesh.props.top_radius === '0.0' ? 'cone' : 'cylinder';
  return [solid(shape, tone, scaled(matrix, [width, Number(mesh.props.height ?? 2), width]))];
}

const models = new Map();
/** A model is cut in slices this high (metres), each drawn by its box: its outline from afar. */
const SLICES = { building: 2.5, prop: 0.6, furniture: 0.4 };
let SLICE = SLICES.building;
const READERS = {
  5121: ['readUInt8', 1],
  5123: ['readUInt16LE', 2],
  5125: ['readUInt32LE', 4],
  5126: ['readFloatLE', 4],
};

/** The outline of a glb: stacked boxes, neighbours of the same size joined. */
function model(path) {
  const key = `${path}/${SLICE}`;
  const known = models.get(key);
  if (known) return known;
  const parts = [];
  models.set(key, parts);
  if (!existsSync(join(game, path))) return parts;
  const bytes = readFileSync(join(game, path));
  const jsonLength = bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString('utf8'));
  const data = bytes.subarray(28 + jsonLength);
  const read = (index, width) => {
    const accessor = json.accessors[index];
    const view = json.bufferViews[accessor.bufferView];
    const [method, size] = READERS[accessor.componentType];
    const stride = view.byteStride ?? size * width;
    const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    return Array.from({ length: accessor.count }, (_, i) =>
      Array.from({ length: width }, (_, k) => data[method](start + i * stride + k * size)),
    );
  };
  const slices = new Map();
  const visit = (index, above) => {
    const node = json.nodes[index];
    const own = multiply(
      above,
      node.matrix
        ? [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14].map((i) => node.matrix[i])
        : [
            ...scaled(quaternion(node.rotation ?? [0, 0, 0, 1]), node.scale ?? [1, 1, 1]).slice(
              0,
              9,
            ),
            ...(node.translation ?? [0, 0, 0]),
          ],
    );
    for (const part of json.meshes?.[node.mesh]?.primitives ?? []) {
      const color = json.materials?.[part.material]?.pbrMetallicRoughness?.baseColorFactor;
      const tone = toneOf(color ? color.slice(0, 3).map((c) => c ** (1 / 2.2)) : GREY);
      const points = read(part.attributes.POSITION, 3).map((v) => apply(own, v));
      const order =
        part.indices === undefined ? points.map((_, i) => i) : read(part.indices, 1).flat();
      for (let i = 0; i + 2 < order.length; i += 3)
        slice(
          slices,
          [0, 1, 2].map((k) => points[order[i + k]]),
          tone,
        );
    }
    for (const child of node.children ?? []) visit(child, own);
  };
  for (const root of json.scenes?.[json.scene ?? 0]?.nodes ?? []) visit(root, ONE);

  // The first and last slices stop where the model does.
  const heights = [...slices.values()].flatMap((s) => [s.low, s.high]);
  const [floor, roof] = [Math.min(...heights), Math.max(...heights)];
  let last = null;
  for (const [level, { min, max, tones: areas }] of [...slices].sort((a, b) => a[0] - b[0])) {
    const tone = [...areas].sort((a, b) => b[1] - a[1])[0][0];
    const box = {
      x0: min[0],
      x1: max[0],
      z0: min[1],
      z1: max[1],
      y0: Math.max(floor, level * SLICE),
      y1: Math.min(roof, (level + 1) * SLICE),
      tone,
    };
    const same =
      last &&
      last.y1 === box.y0 &&
      ['x0', 'x1', 'z0', 'z1'].every((k) => Math.abs(last[k] - box[k]) < 1);
    if (same) last.y1 = box.y1;
    else parts.push((last = box));
  }
  models.set(
    key,
    parts.map(({ x0, x1, y0, y1, z0, z1, tone }) =>
      solid(
        'box',
        tone,
        scaled(moved(ONE, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]), [
          x1 - x0,
          y1 - y0,
          z1 - z0,
        ]),
      ),
    ),
  );
  return models.get(key);
}

/** Adds a triangle to the slices it goes through. */
function slice(slices, triangle, tone) {
  const heights = triangle.map((p) => p[1]);
  const [a, b, c] = triangle;
  const [u, v] = [b, c].map((p) => p.map((n, i) => n - a[i]));
  const area =
    Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
  const top = Math.max(...heights);
  for (let level = Math.floor(Math.min(...heights) / SLICE); level * SLICE < top; level++) {
    const [low, high] = [level * SLICE, (level + 1) * SLICE];
    const known = slices.get(level) ?? {
      min: [Infinity, Infinity],
      max: [-Infinity, -Infinity],
      tones: new Map(),
      low: Infinity,
      high: -Infinity,
    };
    slices.set(level, known);
    known.low = Math.min(known.low, ...heights);
    known.high = Math.max(known.high, ...heights);
    known.tones.set(tone, (known.tones.get(tone) ?? 0) + area);
    const reach = ([x, , z]) => {
      known.min = [Math.min(known.min[0], x), Math.min(known.min[1], z)];
      known.max = [Math.max(known.max[0], x), Math.max(known.max[1], z)];
    };
    triangle.forEach((from, i) => {
      const to = triangle[(i + 1) % 3];
      if (from[1] >= low && from[1] <= high) reach(from);
      for (const height of [low, high]) {
        const t = (height - from[1]) / (to[1] - from[1]);
        if (t > 0 && t < 1) reach(from.map((n, k) => n + (to[k] - n) * t));
      }
    });
  }
}

/** What a scene is made of, its instances included; `pad` is the slab it stands on. */
function shapeOf(path, depth = 0) {
  if (path.endsWith('.glb')) return { solids: model(path), pad: null };
  const scene = parse(path);
  const solids = [];
  let pad = null;
  const holes = new Set();
  for (const { node, path: at, matrix } of placed(scene)) {
    if (!matrix) continue;
    const inHole = [...holes].some((hole) => at.startsWith(`${hole}/`));
    if (node.props.operation === '2' || node.props.operation === '1' || inHole) {
      holes.add(at);
      continue;
    }
    if (node.type === 'CSGBox3D' && at.startsWith('TerrainPad/')) {
      const size = vector(node.props.size, [1, 1, 1]);
      pad ??= [matrix[9], matrix[11], size[0], size[2]];
    } else if (node.type?.startsWith('CSG')) solids.push(...csg(scene, node, matrix));
    else if (node.type === 'MeshInstance3D') solids.push(...primitive(scene, node, matrix));
    const file = scene.ext.get(node.instance);
    if (file && depth < MAX_DEPTH && /\.(tscn|glb)$/.test(file)) {
      const inner = shapeOf(file, depth + 1);
      solids.push(...inner.solids.map((s) => ({ ...s, matrix: multiply(matrix, s.matrix) })));
      if (node.parent === undefined) pad ??= inner.pad;
    }
  }
  return { solids, pad };
}

const short = (n, digits = 2) => Number(n.toFixed(digits)) + 0;
/** Upright solids, which nearly all are, take 9 numbers: shape, tone, place, size, turn. */
function compact({ shape, tone, matrix: m }) {
  const upright = Math.abs(m[1]) + Math.abs(m[7]) + Math.abs(m[3]) + Math.abs(m[5]) < 1e-3;
  const place = m.slice(9).map((v) => short(v));
  if (!upright) return [shape, tone, ...place, ...m.slice(0, 9).map((v) => short(v, 3))];
  const size = [lengthOf(m, 0), lengthOf(m, 1), lengthOf(m, 2)].map((v) => short(v));
  return [shape, tone, ...place, ...size, short(Math.atan2(-m[2], m[0]), 3)];
}

const files = (folder, found = []) => {
  if (!existsSync(join(game, folder))) return found;
  for (const entry of readdirSync(join(game, folder), { withFileTypes: true })) {
    const path = `${folder}/${entry.name}`;
    if (entry.isDirectory()) files(path, found);
    else if (entry.name.endsWith('.tscn')) found.push(path);
  }
  return found.sort();
};

/** Stacked by the game from as many rooms as each asks for: drawn from its `homes`, not from here. */
const HOMES = `${STRUCTURES}/buildings/spawn_building.tscn`;

const buildings = {};
const kinds = [
  ...FOLDERS.flatMap((f) => files(f)).map((path) => [
    path,
    path === FURNITURE ? 'furniture' : 'building',
  ]),
  ...PROPS.flatMap((f) => files(f)).map((path) => [path, 'prop']),
];
for (const [path, kind] of kinds) {
  if (path === HOMES) continue;
  SLICE = SLICES[kind];
  const { solids, pad } = shapeOf(path);
  const kept = solids
    .filter((s) => largest(s) >= SMALLEST[kind])
    .sort((a, b) => volume(b) - volume(a))
    .slice(0, MOST_PARTS);
  if (kept.length === 0) continue;
  buildings[path] = {
    solids: kept.map(compact),
    ...(pad ? { pad: pad.map((v) => short(v)) } : {}),
  };
}

// --- Streets and planned buildings -----------------------------------------------------------
const scriptOf = (scene, node) =>
  scene.ext.get(/ExtResource\("([^"]*)"\)/.exec(node.props.script ?? '')?.[1]) ?? '';

/** A curve's points (each: way in, way out, place), its bends cut into short lines. */
function line(scene, node, matrix) {
  const curve = scene.sub.get(/SubResource\("([^"]*)"\)/.exec(node.props.curve ?? '')?.[1]);
  const flat = numbers(/PackedVector3Array\(([^)]*)\)/.exec(curve?.props._data ?? '')?.[1]);
  const knots = [];
  for (let i = 0; i + 8 < flat.length; i += 9) {
    knots.push({
      into: flat.slice(i, i + 3),
      out: flat.slice(i + 3, i + 6),
      at: flat.slice(i + 6, i + 9),
    });
  }
  const points = [];
  knots.forEach((from, i) => {
    points.push(from.at);
    const to = knots[i + 1];
    if (!to || [...from.out, ...to.into].every((v) => v === 0)) return;
    for (let step = 1; step < 6; step++) {
      const t = step / 6;
      const u = 1 - t;
      points.push(
        [0, 1, 2].map(
          (k) =>
            u ** 3 * from.at[k] +
            3 * u * u * t * (from.at[k] + from.out[k]) +
            3 * u * t * t * (to.at[k] + to.into[k]) +
            t ** 3 * to.at[k],
        ),
      );
    }
  });
  return points.flatMap((p) => {
    const [x, , z] = apply(matrix, p);
    return [short(x, 1), short(z, 1)];
  });
}

const layouts = {};
for (const path of LAYOUTS.flatMap((f) => files(f))) {
  const scene = parse(path);
  const layout = { roads: [], fences: [], items: [] };
  for (const { node, matrix } of placed(scene)) {
    if (!matrix) continue;
    const script = scriptOf(scene, node);
    if (script.endsWith('village_road.gd')) {
      const points = line(scene, node, matrix);
      const width = Number(node.props.width_m ?? 12);
      if (points.length >= 4)
        layout.roads.push({ kind: node.props.kind === '1' ? 'path' : 'road', width, points });
    } else if (script.endsWith('village_fence.gd')) {
      const points = line(scene, node, matrix);
      if (points.length >= 4)
        layout.fences.push({ height: Number(node.props.height_m ?? 2), points });
    }
    const file = scene.ext.get(node.instance);
    if (!file || !(buildings[file] || file === HOMES)) continue;
    const homes = ['rows', 'cols', 'floors'].map((k) => Number(node.props[k] ?? 1));
    layout.items.push({
      scene: file,
      at: [matrix[9], matrix[11], Math.atan2(-matrix[2], matrix[0])].map((v) => short(v)),
      ...(file === HOMES ? { homes } : {}),
    });
  }
  layouts[path] = layout;
}

keep(
  'Buildings and villages',
  'apps/nebula/src/village/kit.json',
  { shapes: SHAPES, tones, buildings, layouts },
  { compact: true },
);
