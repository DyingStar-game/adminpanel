import { dot, type V } from '@dyingstar-admin/schemas';
import type { Projection, Viewport } from '~/lib/camera';
import { SHAPES, type Shape } from './kit';
import { CORNER_FLOATS, cornersOf } from './shapes';
import { frameAt, SOLID_FLOATS, STREET_FLOATS, type Town } from './town';

/**
 * The frame of a town on the screen: `x`, `y` and `z` are what a metre east, up and south add to
 * the clip place (x, y, depth), `origin` is its middle. Kept apart from the size of the planet:
 * thousands of kilometres and a doorstep do not fit in the numbers of a graphics card.
 */
const VIEW = `
uniform vec3 origin, axisX, axisY, axisZ;
vec4 seen(vec3 p) { return vec4(origin + axisX * p.x + axisY * p.y + axisZ * p.z, 1.0); }`;

const SOLID_VERTEX = `#version 300 es
layout(location = 0) in vec3 corner0;
layout(location = 1) in vec3 facing;
layout(location = 2) in vec3 baseX;
layout(location = 3) in vec3 baseY;
layout(location = 4) in vec3 baseZ;
layout(location = 5) in vec3 middle;
layout(location = 6) in vec4 tone;
uniform vec3 sun;
uniform bool shadow;
uniform float least;
uniform bool person;
out vec3 at, normal, spot;
flat out vec3 size;
out vec4 color;
${VIEW}
/** Steps in a metre: legs and arms follow the ground covered, so nobody slides. */
const float STRIDE = 4.2;
void main() {
  vec3 corner = corner0;
  if (person) {
    float swing = sin(dot(middle, normalize(baseZ)) * STRIDE) * sign(corner.x);
    if (abs(corner.x) > 0.31) corner.z -= swing * max(0.0, 0.31 - corner.y) * 0.9;
    else if (corner.y < -0.04) corner.z += swing * (-0.04 - corner.y) * 1.1;
  }
  // From far, a rock keeps a size one can see.
  float grown = max(1.0, least / length(baseX));
  at = middle + (baseX * corner.x + baseY * corner.y + baseZ * corner.z) * grown;
  normal = normalize(baseX * facing.x / dot(baseX, baseX) + baseY * facing.y / dot(baseY, baseY)
    + baseZ * facing.z / dot(baseZ, baseZ));
  color = tone;
  size = vec3(length(baseX), length(baseY), length(baseZ));
  spot = corner * size;
  vec3 p = at;
  // Laid on the ground, away from the sun; a low sun does not throw it across the country.
  if (shadow) p = vec3(at.xz - sun.xz / max(sun.y, 0.25) * max(at.y, 0.0), 0.0).xzy;
  gl_Position = seen(p);
}`;

/** Windows are a drawing, not data: they give the scale of a wall, and life to the night. */
const SOLID_FRAGMENT = `#version 300 es
precision highp float;
in vec3 at, normal, spot;
flat in vec3 size;
in vec4 color;
uniform vec3 sun;
uniform bool shadow;
uniform float day, windows, glow, cut;
uniform bool person;
uniform vec3 eye;
out vec4 pixel;
float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  if (!shadow && at.y > cut) discard;
  // What is under the ground casts no shadow on it.
  if (shadow && at.y < -0.5) discard;
  if (shadow) { pixel = vec4(0.0, 0.0, 0.0, 0.42 * day * color.a); return; }
  vec3 n = normalize(normal);
  // The far wall of an open building, seen from within.
  bool within = dot(n, eye) < 0.0;
  if (within) n = -n;
  float lamp = max(dot(n, normalize(vec3(-0.45, 0.8, 0.4))), 0.0);
  float light = 0.34 + 0.24 * lamp + day * (0.12 + 0.6 * max(dot(n, sun), 0.0));
  light *= 0.72 + 0.28 * smoothstep(0.0, 4.0, at.y);
  vec3 dress = color.rgb;
  if (person) {
    // A coat of their colour, dark trousers, a face.
    float height = spot.y / size.y;
    if (height > 0.33) dress = vec3(0.86, 0.68, 0.55);
    else if (height < -0.03) dress = color.rgb * 0.38;
  }
  vec3 paint = pow(dress, vec3(1.15)) * vec3(1.05, 1.0, 0.93);
  // What one looks for stays bright at night.
  vec3 seen = paint * mix(light, 1.0, glow);
  // The walls end in a bright line where they are cut.
  if (cut - at.y < 0.12) seen *= 1.8;
  bool building = !within && min(min(size.x, size.z), size.y) > 2.4;
  if (building && n.y > 0.95) {
    // The edge of a flat roof catches the light, its inside less.
    vec2 rim = size.xz * 0.5 - abs(spot.xz);
    seen *= mix(1.22, 0.92, smoothstep(0.35, 0.6, min(rim.x, rim.y)));
  }
  if (building && windows > 0.0 && abs(n.y) < 0.1 && at.y > 0.4) {
    vec2 wall = vec2(dot(at.xz, vec2(n.z, -n.x)) / 2.6, at.y / 2.6);
    vec2 cell = floor(wall), inside = fract(wall);
    vec2 pane = smoothstep(vec2(0.24, 0.3), vec2(0.3, 0.36), inside)
      * smoothstep(vec2(0.24, 0.2), vec2(0.3, 0.26), 1.0 - inside);
    vec2 side = floor(n.xz * 2.0 + 0.5);
    float who = chance(cell + side * 17.0 + floor(color.rg * 90.0));
    float glass = pane.x * pane.y * windows * step(0.35, who);
    float lit = step(0.62, who) * (1.0 - day);
    seen = mix(seen, mix(vec3(0.05, 0.065, 0.085) * (0.6 + day), vec3(1.0, 0.74, 0.38) * 1.1, lit), glass * 0.9);
  }
  pixel = vec4(seen * color.a, color.a);
}`;

const STREET_VERTEX = `#version 300 es
layout(location = 0) in vec3 point;
out float kind;
${VIEW}
void main() { kind = point.z; gl_Position = seen(vec3(point.x, 0.0, point.y)); }`;

const STREET_FRAGMENT = `#version 300 es
precision mediump float;
in float kind;
uniform float day;
out vec4 pixel;
void main() {
  vec3 tone = mix(vec3(0.2, 0.2, 0.215), vec3(0.42, 0.33, 0.24), kind);
  float there = mix(0.95, 0.75, kind);
  pixel = vec4(tone * (0.6 + 0.6 * day) * there, there);
}`;

type Uniforms = (name: string) => WebGLUniformLocation | null;
interface Program {
  program: WebGLProgram;
  at: Uniforms;
}
interface Drawn {
  solids: { shape: Shape; array: WebGLVertexArrayObject; corners: number; count: number }[];
  inside: Drawn['solids'];
  streets: { array: WebGLVertexArrayObject; count: number };
  buffers: WebGLBuffer[];
}
interface Card {
  gl: WebGL2RenderingContext;
  solid: Program;
  street: Program;
  shapes: { buffer: WebGLBuffer; corners: number }[];
}

/** Of a solid: the attribute, its numbers, and where they start. */
const INSTANCE = [
  [2, 3, 0],
  [3, 3, 3],
  [4, 3, 6],
  [5, 3, 9],
  [6, 4, 12],
] as const;
/** How bright it is indoors, day and night. */
const LAMPS = 0.45;
/** Small things among large ones: their least size on the screen, how bright they stay. */
const STANDS_OUT: Partial<Record<Shape, { pixels: number; glow: number }>> = {
  rock: { pixels: 9, glow: 0.8 },
  person: { pixels: 0, glow: 0.65 },
};
/** Closer than this, walls have windows (metres per pixel). */
const WINDOWS_FROM = 0.9;
/** Closer than this, roofs then floors go as one comes nearer (metres per pixel). */
const OPEN_FROM = 0.28;
/** At the closest the walls of a ground floor are left, a little lower than who stands there. */
const LOWEST_CUT = { height: 1.5, at: 0.05, perScale: 110 };
/** People stand taller than the walls left of their floor. */
const OVER_CUT = 0.8;

/** Height above which nothing is drawn (metres), at a scale of the map; none from afar. */
export const cutAt = (metresPerPixel: number) =>
  metresPerPixel > OPEN_FROM
    ? Infinity
    : LOWEST_CUT.height + Math.max(0, metresPerPixel - LOWEST_CUT.at) * LOWEST_CUT.perScale;

/** Half the depth drawn around a town's middle (metres): its size, and its highest mast. */
const DEPTH = 16_000;
/** Towns kept on the graphics card. */
const KEPT = 24;

/** Where a town lies for the graphics card: what `VIEW` asks for. */
export function townFrame(
  at: V,
  projection: Projection,
  view: Viewport,
  radius = 0,
  reference = at,
) {
  const { east, north, center, globe, toScreen } = projection;
  const place = frameAt(at);
  const middle = toScreen(at);
  // Towns hide each other as they stand, on the same scale of depth.
  const away = radius * (dot(reference, center) - dot(at, center));
  return {
    axes: { x: place.east, y: at, z: place.south },
    origin: [(2 * middle.x) / view.width - 1, 1 - (2 * middle.y) / view.height, away / DEPTH] as V,
    /** What a metre along `axis` adds, `metresPerPixel` being the map's. */
    along: (axis: V, metresPerPixel: number): V => [
      (2 * dot(axis, east)) / metresPerPixel / view.width,
      (2 * dot(axis, north)) / metresPerPixel / view.height,
      -dot(axis, center) / DEPTH,
    ],
    globe,
  };
}

/** Draws towns on the graphics card, on a canvas of its own the map copies over its ground. */
export class TownPainter {
  private readonly canvas = document.createElement('canvas');
  private card: Card | null | undefined;
  private readonly towns = new Map<Town, Drawn>();
  private crowd: { array: WebGLVertexArrayObject; buffer: WebGLBuffer } | undefined;

  constructor() {
    this.canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.towns.clear();
      this.crowd = undefined;
      this.card = undefined;
    });
  }

  /** The towns as they are seen, the rest transparent; null when the card cannot. */
  paint(
    view: Viewport,
    metresPerPixel: number,
    projection: Projection,
    /** Direction of the sun from the body's centre; null: full day. */
    sun: V | null,
    towns: readonly Town[],
    ratio: number,
    /** Who is in a town now, as solids. */
    people?: (town: Town) => readonly Float32Array[],
  ): HTMLCanvasElement | null {
    if (this.card === undefined) this.card = this.prepare();
    if (!this.card || this.card.gl.isContextLost()) return null;
    const { gl, solid, street } = this.card;
    const width = Math.round(view.width * ratio);
    const height = Math.round(view.height * ratio);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    for (const town of towns) {
      const still = this.sent(gl, town);
      const drawn = people ? this.crowded(gl, still, people(town)) : still;
      const frame = townFrame(
        town.at,
        projection,
        view,
        projection.globe * metresPerPixel,
        towns[0]?.at,
      );
      const { x, y, z } = frame.axes;
      // Straight above when the body has no sun: short shadows, full day.
      const lamp: V = sun ? [dot(sun, x), dot(sun, y), dot(sun, z)] : [0, 1, 0];
      const day = Math.min(1, Math.max(0, 0.5 + lamp[1] * 3));
      for (const { program, at } of [street, solid]) {
        gl.useProgram(program);
        gl.uniform3fv(at('origin'), frame.origin);
        gl.uniform3fv(at('axisX'), frame.along(x, metresPerPixel));
        gl.uniform3fv(at('axisY'), frame.along(y, metresPerPixel));
        gl.uniform3fv(at('axisZ'), frame.along(z, metresPerPixel));
        gl.uniform1f(at('day'), day);
      }
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(street.program);
      gl.bindVertexArray(drawn.streets.array);
      gl.drawArrays(gl.TRIANGLES, 0, drawn.streets.count);

      gl.useProgram(solid.program);
      const { center } = projection;
      gl.uniform3fv(solid.at('eye'), [dot(center, x), dot(center, y), dot(center, z)]);
      gl.uniform3fv(solid.at('sun'), lamp);
      gl.uniform1f(
        solid.at('windows'),
        Math.min(1, Math.max(0, 3 * (1 - metresPerPixel / WINDOWS_FROM))),
      );
      if (day > 0) {
        // Each point of the ground is darkened once, however many walls stand in its light.
        gl.enable(gl.STENCIL_TEST);
        gl.stencilFunc(gl.EQUAL, 0, 255);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
        this.solids(gl, solid.at, drawn, true, metresPerPixel);
        gl.disable(gl.STENCIL_TEST);
      }
      gl.enable(gl.DEPTH_TEST);
      this.solids(gl, solid.at, drawn, false, metresPerPixel);
      if (metresPerPixel <= OPEN_FROM)
        this.solids(gl, solid.at, { solids: drawn.inside }, false, metresPerPixel, LAMPS);
    }
    gl.bindVertexArray(null);
    this.forget(gl);
    return this.canvas;
  }

  private solids(
    gl: WebGL2RenderingContext,
    at: Uniforms,
    { solids }: Pick<Drawn, 'solids'>,
    shadow: boolean,
    metresPerPixel: number,
    lamps = 0,
  ) {
    const cut = Math.min(1e6, cutAt(metresPerPixel));
    gl.uniform1i(at('shadow'), shadow ? 1 : 0);
    for (const { shape, array, corners, count } of solids) {
      const { pixels = 0, glow = lamps } = STANDS_OUT[shape] ?? {};
      gl.uniform1f(at('least'), pixels * metresPerPixel);
      gl.uniform1f(at('glow'), glow);
      gl.uniform1i(at('person'), shape === 'person' ? 1 : 0);
      gl.uniform1f(at('cut'), shape === 'person' ? cut + OVER_CUT : cut);
      gl.bindVertexArray(array);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, corners, count);
    }
  }

  /** The town with people in it: one buffer, filled again for each image. */
  private crowded(
    gl: WebGL2RenderingContext,
    drawn: Drawn,
    people: readonly Float32Array[],
  ): Drawn {
    const person = this.card?.shapes[SHAPES.indexOf('person')];
    const length = people.reduce((sum, some) => sum + some.length, 0);
    if (!person || length === 0) return drawn;
    const all = new Float32Array(length);
    people.reduce((from, some) => (all.set(some, from), from + some.length), 0);
    this.crowd ??= { array: gl.createVertexArray(), buffer: gl.createBuffer() };
    const { array, buffer } = this.crowd;
    gl.bindVertexArray(array);
    this.instances(gl, person.buffer, buffer, all, gl.DYNAMIC_DRAW);
    const count = length / SOLID_FLOATS;
    const walkers = { shape: 'person' as const, array, corners: person.corners, count };
    return { ...drawn, solids: [...drawn.solids, walkers] };
  }

  /** Describes solids to the vertex array at hand: a shape, repeated. */
  private instances(
    gl: WebGL2RenderingContext,
    shape: WebGLBuffer,
    buffer: WebGLBuffer,
    data: Float32Array,
    usage: number,
  ) {
    gl.bindBuffer(gl.ARRAY_BUFFER, shape);
    attribute(gl, 0, 3, CORNER_FLOATS, 0);
    attribute(gl, 1, 3, CORNER_FLOATS, 3);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    for (const [index, size, from] of INSTANCE) {
      attribute(gl, index, size, SOLID_FLOATS, from);
      gl.vertexAttribDivisor(index, 1);
    }
  }

  private sent(gl: WebGL2RenderingContext, town: Town): Drawn {
    const known = this.towns.get(town);
    if (known) {
      this.towns.delete(town);
      this.towns.set(town, known);
      return known;
    }
    const buffers: WebGLBuffer[] = [];
    const buffer = () => {
      const made = gl.createBuffer();
      buffers.push(made);
      return made;
    };
    const sent = (from: Town['solids']) =>
      SHAPES.flatMap((shape, i) => {
        const data = from[shape];
        const model = this.card?.shapes[i];
        if (data.length === 0 || !model) return [];
        const array = gl.createVertexArray();
        gl.bindVertexArray(array);
        this.instances(gl, model.buffer, buffer(), data, gl.STATIC_DRAW);
        return [{ shape, array, corners: model.corners, count: data.length / SOLID_FLOATS }];
      });
    const solids = sent(town.solids);
    const inside = sent(town.inside);
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer());
    gl.bufferData(gl.ARRAY_BUFFER, town.streets, gl.STATIC_DRAW);
    attribute(gl, 0, 3, STREET_FLOATS, 0);
    const drawn = {
      solids,
      inside,
      streets: { array, count: town.streets.length / STREET_FLOATS },
      buffers,
    };
    this.towns.set(town, drawn);
    return drawn;
  }

  private forget(gl: WebGL2RenderingContext) {
    for (const [town, { solids, inside, streets, buffers }] of this.towns) {
      if (this.towns.size <= KEPT) return;
      for (const { array } of [...solids, ...inside, streets]) gl.deleteVertexArray(array);
      for (const buffer of buffers) gl.deleteBuffer(buffer);
      this.towns.delete(town);
    }
  }

  private prepare(): Card | null {
    const gl = this.canvas.getContext('webgl2', { preserveDrawingBuffer: true, stencil: true });
    if (!gl) return null;
    const solid = programOf(gl, SOLID_VERTEX, SOLID_FRAGMENT);
    const street = programOf(gl, STREET_VERTEX, STREET_FRAGMENT);
    if (!solid || !street) return null;
    const shapes = SHAPES.map((shape) => {
      const corners = cornersOf(shape);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
      return { buffer, corners: corners.length / CORNER_FLOATS };
    });
    return { gl, solid, street, shapes };
  }
}

function attribute(
  gl: WebGL2RenderingContext,
  index: number,
  size: number,
  stride: number,
  from: number,
) {
  gl.enableVertexAttribArray(index);
  gl.vertexAttribPointer(index, size, gl.FLOAT, false, stride * 4, from * 4);
}

function programOf(gl: WebGL2RenderingContext, vertex: string, fragment: string): Program | null {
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
      console.error('Towns not drawn:', gl.getShaderInfoLog(shader));
    }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('Towns not drawn:', gl.getProgramInfoLog(program));
    return null;
  }
  const uniforms = new Map<string, WebGLUniformLocation | null>();
  return {
    program,
    at: (name) => {
      if (!uniforms.has(name)) uniforms.set(name, gl.getUniformLocation(program, name));
      return uniforms.get(name) ?? null;
    },
  };
}
