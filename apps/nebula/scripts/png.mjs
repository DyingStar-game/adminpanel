/** The mean colour of a picture, `#rrggbb`: what a texture looks like from far away. */
import { Buffer } from 'node:buffer';
import { inflateSync } from 'node:zlib';

/** Bytes a pixel takes, by PNG colour type (grey, RGB, RGBA). */
const CHANNELS = { 0: 1, 2: 3, 6: 4 };

export function meanColor(bytes) {
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  const channels = CHANNELS[bytes[25]];
  if (bytes[24] !== 8 || !channels || bytes[28] !== 0)
    throw new Error('Only plain 8-bit pictures are read. Their step needs a look.');
  const parts = [];
  for (let at = 8; at < bytes.length;) {
    const length = bytes.readUInt32BE(at);
    if (bytes.toString('latin1', at + 4, at + 8) === 'IDAT')
      parts.push(bytes.subarray(at + 8, at + 8 + length));
    at += length + 12;
  }
  const data = inflateSync(Buffer.concat(parts));
  const stride = width * channels;
  const sums = [0, 0, 0];
  let above = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const start = y * (stride + 1);
    const line = new Uint8Array(stride);
    for (let i = 0; i < stride; i++) {
      const left = i >= channels ? line[i - channels] : 0;
      const up = above[i];
      const corner = i >= channels ? above[i - channels] : 0;
      line[i] = data[start + 1 + i] + guess(data[start], left, up, corner);
      const channel = i % channels;
      if (channels === 1) for (const k of [0, 1, 2]) sums[k] += line[i];
      else if (channel < 3) sums[channel] += line[i];
    }
    above = line;
  }
  const hex = (sum) =>
    Math.round(sum / (width * height))
      .toString(16)
      .padStart(2, '0');
  return `#${sums.map(hex).join('')}`;
}

/** What a PNG line expects at a byte, by its filter. */
function guess(filter, left, up, corner) {
  if (filter === 1) return left;
  if (filter === 2) return up;
  if (filter === 3) return (left + up) >> 1;
  if (filter !== 4) return 0;
  const [a, b, c] = [up - corner, left - corner, left + up - 2 * corner].map(Math.abs);
  return a <= b && a <= c ? left : b <= c ? up : corner;
}
