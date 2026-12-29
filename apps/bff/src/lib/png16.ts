import { inflateSync } from 'node:zlib';

const SIGNATURE = 8;
/** Bytes of a pixel: one 16-bit grey. */
const PIXEL = 2;

/** The values of a 16-bit grey PNG, row by row (the weather service's tables); null for any other. */
export function readPng16(
  png: Uint8Array,
): { width: number; height: number; values: Uint16Array } | null {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  const parts: Uint8Array[] = [];
  let [width, height] = [0, 0];
  for (let at = SIGNATURE; at + 12 <= png.length;) {
    const length = view.getUint32(at);
    const kind = String.fromCharCode(...png.subarray(at + 4, at + 8));
    const data = at + 8;
    if (kind === 'IHDR') {
      [width, height] = [view.getUint32(data), view.getUint32(data + 4)];
      const [depth, color, , , interlaced] = png.subarray(data + 8, data + 13);
      if (depth !== 16 || color !== 0 || interlaced !== 0) return null;
    } else if (kind === 'IDAT') parts.push(png.subarray(data, data + length));
    at = data + length + 4;
  }
  if (!width || !height || parts.length === 0) return null;
  const stride = width * PIXEL;
  const raw = inflateSync(Buffer.concat(parts), { maxOutputLength: (stride + 1) * height });
  const values = new Uint16Array(width * height);
  let above = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)] ?? 0;
    const row = Uint8Array.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let i = 0; i < stride; i++) {
      const left = row[i - PIXEL] ?? 0;
      const up = above[i] ?? 0;
      row[i] = (row[i] ?? 0) + guess(filter, left, up, above[i - PIXEL] ?? 0);
    }
    for (let x = 0; x < width; x++) {
      values[y * width + x] = ((row[x * PIXEL] ?? 0) << 8) | (row[x * PIXEL + 1] ?? 0);
    }
    above = row;
  }
  return { width, height, values };
}

/** What each filter of the format takes from the bytes around. */
function guess(filter: number, left: number, up: number, corner: number): number {
  if (filter === 1) return left;
  if (filter === 2) return up;
  if (filter === 3) return (left + up) >> 1;
  if (filter !== 4) return 0;
  const p = left + up - corner;
  const [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
  return a <= b && a <= c ? left : b <= c ? up : corner;
}
