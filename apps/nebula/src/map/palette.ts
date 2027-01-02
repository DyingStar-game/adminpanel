import { HEALTH_COLORS } from '@/lib/simulation';
import type { Mark, MarkKind } from '~/lib/marks';

/** The map's colours, as values: a canvas does not read CSS variables. */
export const INK = {
  space: '#08080f',
  text: '#e8e8f0',
  soft: '#a6a6ba',
  faint: '#8a8aa0',
  gold: '#ffba08',
  waiting: '#f59e0b',
  halo: 'rgba(8, 8, 15, 0.85)',
  delivery: '#ffba08',
  mining: '#e0854f',
  trade: '#d8cfc4',
  crowd: 'rgba(240, 226, 208, 0.75)',
};

export const KIND_COLORS: Record<MarkKind, string> = {
  village: '#e9dcc9',
  npc: '#7cc4f5',
  player: '#ffba08',
  vehicle: '#f0a35e',
  depot: '#b9b2a8',
  mine: '#c98d5a',
  herd: '#9bd17b',
  storm: '#d9b38c',
  lava: '#ff6b3d',
  discovery: '#5fd0c5',
  station: '#c3b5fd',
  rock: '#c78d9b',
  object: '#8f8a9e',
};

const MACHINE_COLORS = { running: '#5fd0c5', broken: '#f59e0b' };

export const markColor = (mark: Mark) =>
  mark.machine
    ? MACHINE_COLORS[mark.machine.broken ? 'broken' : 'running']
    : mark.kind === 'village' && mark.health && mark.health !== 'none' && mark.health !== 'ok'
      ? HEALTH_COLORS[mark.health]
      : mark.live === false
        ? INK.faint
        : KIND_COLORS[mark.kind];

/** `#rrggbb` scaled towards black. */
export function shade(hex: string, k: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const channel = (shift: number) => Math.round(((n >> shift) & 255) * k);
  return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`;
}
