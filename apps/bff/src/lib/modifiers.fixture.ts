import { deflateSync } from 'node:zlib';

/** Terrain modifiers as `publish_tiles.py` writes them, for the tests. */
interface ZoneRecord {
  /** 0 the whole tile, 1 an outline. */
  covers: number;
  rank: number;
  /** Words of the string table: key, value. */
  props: [number, number][];
  /** 1e-7 degree: longitude, latitude. */
  corners?: [number, number][];
}
interface RoadRecord {
  metres: number;
  /** Word of the string table: `highway`, `road`, `railway`. */
  type?: number;
  points: [number, number][];
}

const u8 = (v: number) => [v];
const u16 = (v: number) => [v & 255, (v >> 8) & 255];
const i32 = (v: number) => [...u16(v & 0xffff), ...u16((v >>> 16) & 0xffff)];
const f32 = (v: number) => [...new Uint8Array(new Float32Array([v]).buffer)];

const zoneBytes = ({ covers, rank, props, corners = [] }: ZoneRecord) => [
  ...[...u16(2), ...u8(covers), ...u8(props.length), ...i32(0)],
  ...[...u16(corners.length), ...u16(rank)],
  ...props.flatMap(([key, value]) => [...u16(key), ...u8(1), ...u8(0), ...i32(value)]),
  ...corners.flatMap((corner) => corner.flatMap(i32)),
];
const roadBytes = ({ metres, type = 0xffff, points }: RoadRecord) => [
  ...[type, 0xffff, 0xffff, 2].flatMap(u16),
  ...[...f32(metres), ...f32(100), ...i32(7), ...i32(points.length), ...i32(0)],
  ...points.flatMap((point) => [...point.flatMap(i32), ...f32(0)]),
];

/** A tile with its envelope; a kind nobody reads comes first, as in the real ones. */
export function writeTile(zones: ZoneRecord[], roads: RoadRecord[] = []): Uint8Array {
  const blocks = [
    { kind: 6, count: 1, bytes: [1, 2, 3, 4] },
    { kind: 4, count: zones.length, bytes: zones.flatMap(zoneBytes) },
    { kind: 5, count: roads.length, bytes: roads.flatMap(roadBytes) },
  ];
  const content = deflateSync(
    Uint8Array.from([
      ...[...u16(1), ...u16(blocks.length)],
      ...blocks.flatMap((b) => [b.kind, 0, ...u16(b.count), ...i32(b.bytes.length)]),
      ...blocks.flatMap((b) => b.bytes),
    ]),
  );
  return Uint8Array.from([...i32(0x4c545344), ...i32(0), ...i32(1), ...content]);
}
