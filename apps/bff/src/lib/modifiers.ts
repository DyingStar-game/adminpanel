import { inflateSync } from 'node:zlib';
import { PAINT_GRID, placeIn, type HealpixTile, type TerrainPaint } from '@dyingstar-admin/schemas';

/**
 * Reads what the panel needs of a tile of the game's terrain modifiers: the zones of rock and the
 * roads, out of ten other kinds that weigh thirty times more (`DyingStar` ›
 * `scenes/planet/modifier_pack.gd`, "DSMP v1").
 */
export interface Zone {
  rock: string | null;
  color: string | null;
  outline: number[] | null;
  /** The lowest wins where zones overlap. */
  rank: number;
}
export interface Modifiers {
  zones: Zone[];
  roads: Road[];
}
/** A piece of a road, or of a railway: what drives stays off those. */
export type Road = TerrainPaint['roads'][number] & { rail: boolean };

/** What a tile is read with, from the manifest of its version. */
export interface ModifierPack {
  strings: readonly string[];
  /** Layout 2 has four more bytes before the points of a road. */
  roadLayout: number;
}

const ENVELOPE = { magic: 0x4c545344, size: 12, deflated: 1 };
const KIND = { zones: 4, roads: 5 };
const COVERS = { all: 0, outline: 1 };
const TEXT = 1;
const RAILWAY = 'railway';
const DEGREES = 1e-7 * (Math.PI / 180);

/** The content of a published file, or null when it is not one of the tile service's. */
export function openEnvelope(file: Uint8Array): Uint8Array | null {
  if (file.byteLength < ENVELOPE.size) return null;
  const head = new DataView(file.buffer, file.byteOffset, ENVELOPE.size);
  if (head.getUint32(0, true) !== ENVELOPE.magic) return null;
  const content = file.subarray(ENVELOPE.size);
  return head.getUint32(8, true) & ENVELOPE.deflated ? inflateSync(content) : content;
}

export function readModifiers(
  content: Uint8Array,
  tile: HealpixTile,
  { strings, roadLayout }: ModifierPack,
): Modifiers {
  const data = new DataView(content.buffer, content.byteOffset, content.byteLength);
  const u16 = (at: number) => data.getUint16(at, true);
  const u32 = (at: number) => data.getUint32(at, true);
  const text = (at: number) => strings[u16(at)] ?? '';

  /** `count` points of `size` bytes as places in the tile, those falling together kept once. */
  const points = (at: number, count: number, size: number) => {
    const places: number[] = [];
    for (let i = 0; i < count; i++) {
      const lon = data.getInt32(at + i * size, true) * DEGREES;
      const lat = data.getInt32(at + i * size + 4, true) * DEGREES;
      const wide = Math.cos(lat);
      const { u, v } = placeIn(tile, [wide * Math.cos(lon), Math.sin(lat), -wide * Math.sin(lon)]);
      const [x, y] = [Math.round(u * PAINT_GRID), Math.round(v * PAINT_GRID)];
      if (places.at(-2) !== x || places.at(-1) !== y) places.push(x, y);
    }
    return places;
  };

  const found: Modifiers = { zones: [], roads: [] };
  const kinds = u16(2);
  let block = 4 + kinds * 8;
  for (let k = 0; k < kinds; k++) {
    const kind = data.getUint8(4 + k * 8);
    const records = u16(4 + k * 8 + 2);
    let at = block;
    block += u32(4 + k * 8 + 4);
    if (kind === KIND.zones) {
      for (let r = 0; r < records; r++) {
        const covers = data.getUint8(at + 2);
        const properties = data.getUint8(at + 3);
        const corners = u16(at + 8);
        const rank = u16(at + 10);
        at += 12;
        const told = new Map<string, string>();
        for (let p = 0; p < properties; p++, at += 8) {
          if (data.getUint8(at + 2) === TEXT) told.set(text(at), text(at + 4));
        }
        const outline = covers === COVERS.outline ? points(at, corners, 8) : null;
        at += covers === COVERS.all ? 0 : covers === COVERS.outline ? corners * 8 : 8;
        const [rock, color] = [told.get('rock_type') || null, told.get('color_hex') || null];
        const area = covers === COVERS.all || (outline !== null && outline.length >= 6);
        if (area && (rock || color)) found.zones.push({ rock, color, outline, rank });
      }
    } else if (kind === KIND.roads) {
      for (let r = 0; r < records; r++) {
        const rail = text(at) === RAILWAY;
        const metres = Math.round(data.getFloat32(at + 8, true) * 10) / 10;
        const count = u32(at + 20);
        at += roadLayout >= 2 ? 28 : 24;
        const line = points(at, count, 12);
        at += count * 12;
        if (line.length >= 4) found.roads.push({ metres, line, rail });
      }
    }
  }
  return found;
}

/**
 * The zones of a tile, the last on top. A zone that covers a tile whole is written on the coarsest
 * one only: `above` are the zones of those.
 */
export const stack = (own: readonly Zone[], above: readonly Zone[]): TerrainPaint['zones'] =>
  [...above.filter((zone) => !zone.outline), ...own]
    .sort((a, b) => b.rank - a.rank)
    .map(({ rock, color, outline }) => ({ rock, color, outline }));
