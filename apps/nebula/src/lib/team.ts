import { type Colleague, type JournalEntry, type Look } from '@dyingstar-admin/schemas';
import type { Camera } from './camera';
import type { Selection } from '~/stores/view';

/** What someone looks at, said to everybody: not a player, nor a report about one. */
const PRIVATE: readonly Selection['kind'][] = ['player', 'report'];

/** One's own view, as the others are told; null on no body. */
export function lookOf(
  {
    bodyId,
    subject,
    selection,
  }: { bodyId: string | null; subject: string; selection: Selection | null },
  camera: Camera | null,
): Look | null {
  if (!bodyId || !camera) return null;
  const { lat, lon, metresPerPixel } = camera;
  // Turned around the body, a longitude may go past a half turn.
  const round = ((((lon + 180) % 360) + 360) % 360) - 180;
  return {
    bodyId,
    subject,
    lat,
    lon: round,
    metresPerPixel,
    selection: selection && !PRIVATE.includes(selection.kind) ? selection : null,
  };
}

/** "Ada Lovelace", "AL"; "dev-admin", "DA". */
export const initials = ({ name, user }: Pick<Colleague, 'name' | 'user'>) =>
  (name?.trim() || user)
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');

const COLORS = ['#7cc4ff', '#ffb07c', '#9be28f', '#e6a2f5', '#f5dc7a', '#8fe3dc'];
/** Always the same for someone, on every screen. */
export const colorOf = (user: string) =>
  COLORS[[...user].reduce((sum, c) => sum + c.charCodeAt(0), 0) % COLORS.length] ?? '#7cc4ff';

/** What to read again after a change, beside what goes by the name of its section. */
const ALSO: Partial<Record<JournalEntry['section'], string[]>> = {
  items: ['item', 'items-infinite', 'children-counts', 'ancestors', 'body-map'],
  exploration: ['item', 'body-map'],
  events: ['simulation'],
  weather: ['nebula'],
};
export const affectedBy = (news: readonly JournalEntry[]) => [
  ...new Set(news.flatMap(({ section }) => ['journal', section, ...(ALSO[section] ?? [])])),
];
