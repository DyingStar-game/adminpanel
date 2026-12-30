import type { V } from '@dyingstar-admin/schemas';
import type { Projection, Viewport } from '~/lib/camera';
import { INK } from './palette';

/** Of a note on the screen, and of what one clicks (pixels). */
const NOTE = 9;
const FACE = 11;

export interface NoteHit {
  kind: 'note';
  id: string;
  x: number;
  y: number;
  r: number;
}
export interface TeamOnMap {
  people: readonly { user: string; initials: string; color: string; at: V }[];
  notes: readonly { id: string; at: V }[];
  /** Where a note is about to be left. */
  noting: V | null;
}

const within = ({ x, y }: { x: number; y: number }, { width, height }: Viewport) =>
  x > -NOTE && y > -NOTE && x < width + NOTE && y < height + NOTE;

/** The notes left on the ground, and where the colleagues look: over everything else. */
export function drawTeam(
  ctx: CanvasRenderingContext2D,
  view: Viewport,
  { toScreen }: Pick<Projection, 'toScreen'>,
  { people, notes, noting }: TeamOnMap,
  picked: string | undefined,
): NoteHit[] {
  const hits: NoteHit[] = [];
  const pin = (at: V, strong: boolean) => {
    const place = toScreen(at);
    if (!place.front || !within(place, view)) return null;
    // A leaf of paper with its corner turned, standing on its place.
    const [x, y] = [place.x - NOTE, place.y - 2 * NOTE - 4];
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 2 * NOTE, y);
    ctx.lineTo(x + 2 * NOTE, y + 1.2 * NOTE);
    ctx.lineTo(x + 1.2 * NOTE, y + 2 * NOTE);
    ctx.lineTo(x + NOTE, y + 2 * NOTE + 4);
    ctx.lineTo(x, y + 2 * NOTE);
    ctx.closePath();
    ctx.fillStyle = INK.gold;
    ctx.fill();
    ctx.strokeStyle = strong ? INK.text : INK.halo;
    ctx.lineWidth = strong ? 2.5 : 1.5;
    ctx.stroke();
    return { x: place.x, y: place.y - NOTE - 4 };
  };
  for (const { id, at } of notes) {
    const place = pin(at, id === picked);
    if (place) hits.push({ kind: 'note', id, ...place, r: NOTE + 2 });
  }
  if (noting) pin(noting, true);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 10px Poppins, sans-serif';
  for (const { initials, color, at } of people) {
    const place = toScreen(at);
    if (!place.front || !within(place, view)) continue;
    ctx.beginPath();
    ctx.arc(place.x, place.y, FACE, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = INK.halo;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = INK.halo;
    ctx.fillText(initials, place.x, place.y + 0.5);
  }
  return hits;
}
