import {
  cross,
  dot,
  normalize,
  pointOf,
  type HealpixTile,
  type TerrainPaint,
  type V,
} from '@dyingstar-admin/schemas';
import type { Projection, Viewport } from '~/lib/camera';
import { drawPaint } from '~/lib/paint';
import { RIBBON_STRIDE, ribbons } from '~/lib/ribbons';
import type { Ground } from '~/lib/terrain';
import { keyOf, type Found } from '~/lib/tileStore';

/** Brightness of the ground by night and what day adds: signs and names stay in front. */
export const NIGHT = 0.25;
export const DAY = 0.34;
/** Twilight spreads over a few degrees around the horizon. */
export const TWILIGHT = 3;

/**
 * Places are given from the corner of their tile, and the corner itself is brought to the screen
 * with a computer's full precision: a card's numbers are half a metre coarse on a planet, and the
 * ground would shiver under a street.
 */
const PLACED = `
attribute vec3 place;
uniform vec3 clipX, clipY;
uniform vec2 corner;
vec4 onScreen(vec3 p) {
  return vec4(dot(p, clipX) + corner.x, dot(p, clipY) + corner.y, 0.0, 1.0);
}`;

const GROUND_VERTEX = `${PLACED}
attribute vec2 at;
varying vec3 near;
varying vec2 inTile;
void main() {
  near = place;
  inTile = at;
  gl_Position = onScreen(place);
}`;

const DAYLIGHT = `
uniform vec3 sun;
uniform float lit;
float dayAt(vec3 up) {
  return lit > 0.5 ? clamp(0.5 + ${TWILIGHT.toFixed(1)} * dot(up, sun), 0.0, 1.0) : 1.0;
}`;

/**
 * Lit by the body's own sun, and like a paper map from the north-west, so that slopes read at noon
 * and by night too. Hollows are cooler and darker, cliffs bare, as on the game's star map. Closer
 * than the published heights can tell, a grain fixed to the ground takes over: it says nothing, it
 * lets the eye follow the ground.
 */
const GROUND_FRAGMENT = `
precision highp float;
uniform sampler2D relief, paint;
uniform vec3 color, center, northWest, origin;
uniform vec3 cells[3], reliefWindow, paintWindow;
uniform vec3 scales, weights;
uniform vec2 span;
uniform float raised, painted;
varying vec3 near;
varying vec2 inTile;
${DAYLIGHT}
vec4 mixed(vec4 x) { return mod((x * 34.0 + 1.0) * x, 289.0); }
float noise(vec3 p) {
  vec3 cell = floor(p), f = p - cell;
  f = f * f * (3.0 - 2.0 * f);
  cell = mod(cell, 289.0);
  vec4 x = cell.x + vec4(0.0, 1.0, 0.0, 1.0), y = cell.y + vec4(0.0, 0.0, 1.0, 1.0);
  vec4 plane = mixed(mod(mixed(x) + y, 289.0));
  vec4 near = mixed(mod(plane + cell.z, 289.0)) / 289.0;
  vec4 far = mixed(mod(plane + cell.z + 1.0, 289.0)) / 289.0;
  vec4 deep = mix(near, far, f.z);
  vec2 wide = mix(deep.xz, deep.yw, f.x);
  return mix(wide.x, wide.y, f.y) - 0.5;
}
void main() {
  vec3 up = normalize(origin + near);
  if (dot(up, center) < 0.0) discard;
  vec4 texel = texture2D(relief, inTile * reliefWindow.z + reliefWindow.xy);
  vec3 normal = raised > 0.5 ? normalize(texel.rgb * 2.0 - 1.0) : up;
  vec3 lamp = normalize(northWest + up);
  float day = dayAt(up);
  float slope = dot(normal - up, lamp) * 1.3 + dot(normal - up, sun) * lit * day;
  float height = raised > 0.5
    ? clamp((texel.a - span.x) / max(span.y - span.x, 0.02), 0.0, 1.0) : 0.5;
  float cliff = smoothstep(0.03, 0.25, 1.0 - dot(normal, up));
  vec3 rock = mix(vec3(0.68, 0.74, 0.84), vec3(1.16, 1.12, 1.06), height);
  rock = mix(rock, vec3(dot(rock, vec3(0.333))) * 0.9, cliff * 0.5);
  vec3 made = painted > 0.5
    ? texture2D(paint, inTile * paintWindow.z + paintWindow.xy).rgb : color;
  float patches = 1.0;
  for (int i = 0; i < 3; i++) {
    if (weights[i] > 0.0) patches += weights[i] * noise(cells[i] + near * scales[i]);
  }
  float light = (${NIGHT} + ${DAY} * day) * clamp(1.0 + slope, 0.3, 1.9);
  gl_FragColor = vec4(made * rock * light * patches, 1.0);
}`;

/** A road keeps its width, and never gets thinner than a line one can see. */
const ROAD_VERTEX = `${PLACED}
attribute vec4 across;
uniform float metres, radius;
uniform vec3 origin;
varying vec3 up;
varying float side, wide;
void main() {
  float half_ = max(abs(across.w), 0.55 * metres);
  side = sign(across.w);
  wide = half_ / metres;
  up = origin + place;
  gl_Position = onScreen(place + across.xyz * (sign(across.w) * (half_ + 0.5 * metres) / radius));
}`;
const ROAD_FRAGMENT = `
precision highp float;
uniform vec3 center;
varying vec3 up;
varying float side, wide;
${DAYLIGHT}
void main() {
  vec3 here = normalize(up);
  if (dot(here, center) < 0.0) discard;
  float edge = clamp((1.0 - abs(side)) * (wide + 0.5), 0.0, 1.0);
  float strength = mix(0.4, 0.85, smoothstep(0.6, 3.0, wide));
  float light = ${NIGHT} + ${DAY} * dayAt(here);
  gl_FragColor = vec4(vec3(0.36, 0.33, 0.32) * light, 1.0) * edge * strength;
}`;

/** Cuts along a tile's edge: enough for a twelfth of a globe to look round. */
const CUTS = 16;
/** Tiles kept on the graphics card; some four screens. */
const KEPT = 400;
/** Pixels along the edge of a painted tile: as many as it covers on screen. */
const PAINT_SIDE = 128;

/**
 * Camera to clip space: the clip x and y of a direction are its products with these two, less `lift`
 * for y when the camera leans. What is drawn over the ground on the graphics card uses them to land
 * on the same pixels.
 */
export function clipAxes({ east, north, globe, lift }: Projection, view: Viewport) {
  return {
    x: times(east, (2 * globe) / view.width),
    y: times(north, (2 * globe) / view.height),
    lift: (lift * 2 * globe) / view.height,
  };
}
const times = (v: V, k: number): V => [v[0] * k, v[1] * k, v[2] * k];
const plus = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** Towards the north-west of the ground looked at, whichever way the view leans or turns. */
export function northWestOf({ center, north, lean }: Projection): V {
  const under = plus(times(center, Math.cos(lean)), times(north, Math.sin(lean)));
  const east = normalize(cross([0, 1, 0], under)) ?? ([1, 0, 0] as V);
  return normalize(plus(cross(under, east), times(east, -1))) ?? east;
}

/** Where a tile is in one above it: its corner, then its size. */
export function windowOf(tile: HealpixTile, above: HealpixTile): V {
  const times = tile.nside / above.nside;
  return [tile.x / times - above.x, tile.y / times - above.y, 1 / times];
}

/** Three sizes of grain, each fading in and out as one comes closer: none ever pops. */
export function grains(metresPerPixel: number, strength: number) {
  const zoom = Math.log2(metresPerPixel) / 2;
  const first = Math.floor(zoom);
  return [1, 2, 3].map((i) => ({
    metres: 2 * 4 ** (first + i),
    weight: strength * Math.max(0, 1 - Math.abs(first + i - zoom - 1.5) / 1.5),
  }));
}
/** The noise repeats after as many cells. */
const CELLS = 289;
const cellOf = (v: number) => ((v % CELLS) + CELLS) % CELLS;

/** What the ground is made of, besides its tiles. */
export interface Lighting {
  /** `#rrggbb`, where nothing says what the ground is made of. */
  color: string;
  sun: V | null;
  radius: number;
}

/** A tile to draw, with the finest known of its relief and of its rocks. */
export interface Patch {
  tile: HealpixTile;
  relief: Found<Ground> | null;
  paint: Found<TerrainPaint> | null;
}

type Uniforms = (name: string) => WebGLUniformLocation | null;
interface Program {
  handle: WebGLProgram;
  at: Uniforms;
}
interface Card {
  gl: WebGLRenderingContext;
  ground: Program;
  road: Program;
  places: WebGLBuffer;
  corners: WebGLBuffer;
  count: number;
}
interface Strips {
  vertices: WebGLBuffer;
  corners: WebGLBuffer;
  count: number;
  origin: V;
}

/** Things sent to the card, the ones used longest ago dropped first. */
class Sent<K, T> {
  private readonly kept = new Map<K, T>();
  constructor(private readonly free: (thing: T) => void) {}
  get(key: K, send: () => T): T {
    const thing = this.kept.get(key) ?? send();
    this.kept.delete(key);
    this.kept.set(key, thing);
    return thing;
  }
  trim() {
    for (const [key, thing] of this.kept) {
      if (this.kept.size <= KEPT) return;
      this.kept.delete(key);
      this.free(thing);
    }
  }
}

/** Draws ground on the graphics card, on a canvas of its own that the map then copies. */
export class GroundPainter {
  private readonly canvas = document.createElement('canvas');
  private readonly brush = document.createElement('canvas');
  private card: Card | null | undefined;
  private meshes!: Sent<string, WebGLBuffer>;
  private textures!: Sent<object, WebGLTexture>;
  private strips!: Sent<object, Strips>;

  constructor() {
    this.brush.width = PAINT_SIDE;
    this.brush.height = PAINT_SIDE;
    // The card may take its memory back (sleep, another program): all is sent again.
    this.canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
    this.canvas.addEventListener('webglcontextrestored', () => (this.card = undefined));
  }

  /** The globe as it is seen, one pixel for one of the view; null when the card cannot. */
  paint(
    view: Viewport,
    projection: Projection,
    lighting: Lighting,
    patches: readonly Patch[],
    /** Lowest and highest ground of the body, 0 to 1. */
    span: readonly [number, number],
    /** Pixels between two published heights: from how far away the grain is needed. */
    spacing: number,
  ): HTMLCanvasElement | null {
    if (this.card === undefined) this.card = this.prepare();
    if (!this.card || this.card.gl.isContextLost()) return null;
    const { gl, ground, road } = this.card;
    if (this.canvas.width !== view.width || this.canvas.height !== view.height) {
      this.canvas.width = view.width;
      this.canvas.height = view.height;
    }
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const clip = clipAxes(projection, view);
    const { color, sun, radius } = lighting;
    const share = (program: Program) => {
      gl.useProgram(program.handle);
      gl.uniform3fv(program.at('clipX'), clip.x);
      gl.uniform3fv(program.at('clipY'), clip.y);
      gl.uniform3fv(program.at('center'), projection.center);
      gl.uniform3fv(program.at('sun'), sun ?? projection.center);
      gl.uniform1f(program.at('lit'), sun ? 1 : 0);
    };
    const from = ({ at }: Program, origin: V) => {
      gl.uniform3fv(at('origin'), origin);
      gl.uniform2f(at('corner'), dot(origin, clip.x), dot(origin, clip.y) - clip.lift);
    };

    share(ground);
    const { at } = ground;
    const metres = radius / projection.globe;
    const sizes = grains(metres, 0.15 * Math.min(1, Math.max(0, (spacing - 6) / 18)));
    gl.uniform3fv(at('northWest'), northWestOf(projection));
    gl.uniform3fv(
      at('scales'),
      sizes.map((g) => radius / g.metres),
    );
    gl.uniform3fv(
      at('weights'),
      sizes.map((g) => g.weight),
    );
    gl.uniform2fv(at('span'), span);
    const n = Number.parseInt(color.slice(1), 16);
    gl.uniform3f(at('color'), (n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
    gl.uniform1i(at('relief'), 0);
    gl.uniform1i(at('paint'), 1);
    gl.disable(gl.BLEND);
    for (const patch of patches) this.drawPatch(this.card, patch, sizes, lighting, from);

    share(road);
    gl.uniform1f(road.at('metres'), metres);
    gl.uniform1f(road.at('radius'), radius);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // The same tile above several patches is drawn once.
    for (const found of new Map(patches.map((p) => [p.paint?.value, p.paint])).values()) {
      if (found && found.value.roads.length > 0) this.drawRoads(this.card, found, from);
    }
    this.meshes.trim();
    this.textures.trim();
    this.strips.trim();
    return this.canvas;
  }

  private drawPatch(
    { gl, ground, places, corners, count }: Card,
    { tile, relief, paint }: Patch,
    sizes: { metres: number }[],
    { color, radius }: Lighting,
    from: (program: Program, origin: V) => void,
  ) {
    const { at } = ground;
    const origin = pointOf(tile, 0, 0);
    from(ground, origin);
    gl.uniform3fv(
      at('cells'),
      sizes.flatMap(({ metres }) => origin.map((v) => cellOf((v * radius) / metres))),
    );
    gl.uniform1f(at('raised'), relief ? 1 : 0);
    gl.uniform1f(at('painted'), paint ? 1 : 0);
    if (relief) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.reliefOf(gl, relief.value));
      gl.uniform3fv(at('reliefWindow'), windowOf(tile, relief.tile));
    }
    if (paint) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.paintOf(gl, paint.value, color));
      gl.uniform3fv(at('paintWindow'), windowOf(tile, paint.tile));
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, places);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.meshOf(gl, tile, origin));
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, corners);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
  }

  private drawRoads(
    { gl, road }: Card,
    { tile, value }: Found<TerrainPaint>,
    from: (program: Program, origin: V) => void,
  ) {
    const strips = this.strips.get(value, () => {
      const origin = pointOf(tile, 0, 0);
      const { vertices, corners } = ribbons(tile, value.roads, origin);
      return {
        vertices: send(gl, gl.ARRAY_BUFFER, vertices),
        corners: send(gl, gl.ELEMENT_ARRAY_BUFFER, corners),
        count: corners.length,
        origin,
      };
    });
    from(road, strips.origin);
    gl.bindBuffer(gl.ARRAY_BUFFER, strips.vertices);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, RIBBON_STRIDE * 4, 0);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, RIBBON_STRIDE * 4, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, strips.corners);
    gl.drawElements(gl.TRIANGLES, strips.count, gl.UNSIGNED_SHORT, 0);
  }

  private meshOf(gl: WebGLRenderingContext, tile: HealpixTile, origin: V): WebGLBuffer {
    return this.meshes.get(keyOf(tile), () => {
      const points = new Float32Array((CUTS + 1) ** 2 * 3);
      grid((u, v, i) => points.set(plus(pointOf(tile, u, v), times(origin, -1)), i * 3));
      return send(gl, gl.ARRAY_BUFFER, points);
    });
  }

  private reliefOf(gl: WebGLRenderingContext, ground: Ground): WebGLTexture {
    return this.textures.get(ground, () => {
      const { side, texels } = ground;
      return texture(gl, gl.LINEAR, () =>
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, side, side, 0, gl.RGBA, gl.UNSIGNED_BYTE, texels),
      );
    });
  }

  private paintOf(gl: WebGLRenderingContext, paint: TerrainPaint, base: string): WebGLTexture {
    return this.textures.get(paint, () => {
      const ctx = this.brush.getContext('2d', { willReadFrequently: true });
      if (ctx) drawPaint(ctx, PAINT_SIDE, paint, base);
      return texture(gl, gl.LINEAR_MIPMAP_LINEAR, () => {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, this.brush);
        gl.generateMipmap(gl.TEXTURE_2D);
      });
    });
  }

  private prepare(): Card | null {
    const gl = this.canvas.getContext('webgl', {
      // Copied again as it is while the view does not move.
      preserveDrawingBuffer: true,
      antialias: false,
      depth: false,
    });
    if (!gl) return null;
    const ground = build(gl, GROUND_VERTEX, GROUND_FRAGMENT, ['place', 'at']);
    const road = build(gl, ROAD_VERTEX, ROAD_FRAGMENT, ['place', 'across']);
    if (!ground || !road) return null;
    this.meshes = new Sent((buffer) => gl.deleteBuffer(buffer));
    this.textures = new Sent((sent) => gl.deleteTexture(sent));
    this.strips = new Sent(({ vertices, corners }) => {
      gl.deleteBuffer(vertices);
      gl.deleteBuffer(corners);
    });
    const places = new Float32Array((CUTS + 1) ** 2 * 2);
    const corners: number[] = [];
    grid((u, v, i) => {
      places.set([u, v], i * 2);
      if (u === 1 || v === 1) return;
      const under = i + CUTS + 1;
      corners.push(i, i + 1, under, under, i + 1, under + 1);
    });
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    return {
      gl,
      ground,
      road,
      places: send(gl, gl.ARRAY_BUFFER, places),
      corners: send(gl, gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(corners)),
      count: corners.length,
    };
  }
}

function send(gl: WebGLRenderingContext, target: number, data: Float32Array | Uint16Array) {
  const buffer = gl.createBuffer();
  gl.bindBuffer(target, buffer);
  gl.bufferData(target, data, gl.STATIC_DRAW);
  return buffer;
}

function texture(gl: WebGLRenderingContext, shrink: number, fill: () => void): WebGLTexture {
  const made = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, made);
  fill();
  for (const way of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
    gl.texParameteri(gl.TEXTURE_2D, way, gl.CLAMP_TO_EDGE);
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, shrink);
  return made;
}

function build(
  gl: WebGLRenderingContext,
  vertex: string,
  fragment: string,
  attributes: string[],
): Program | null {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('Ground not drawn:', gl.getShaderInfoLog(shader));
    }
    gl.attachShader(program, shader);
  }
  attributes.forEach((name, i) => gl.bindAttribLocation(program, i, name));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('Ground not drawn:', gl.getProgramInfoLog(program));
    return null;
  }
  const known = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => {
    const place = known.get(name) ?? gl.getUniformLocation(program, name);
    known.set(name, place);
    return place;
  };
  return { handle: program, at };
}

function grid(each: (u: number, v: number, index: number) => void) {
  for (let j = 0, i = 0; j <= CUTS; j++) {
    for (let k = 0; k <= CUTS; k++, i++) each(k / CUTS, j / CUTS, i);
  }
}
