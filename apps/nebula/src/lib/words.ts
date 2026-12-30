import { formatQuantity } from '@/lib/simulation';
import type { NebulaText } from '~/i18n';
import { en } from '~/i18n/en';

/** "3 min ago", in the viewer's language. */
export function ago(iso: string, locale: string, now = Date.now()): string {
  const seconds = Math.round((now - Date.parse(iso)) / 1000);
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' });
  if (seconds < 60) return format.format(-Math.max(0, seconds), 'second');
  if (seconds < 3600) return format.format(-Math.round(seconds / 60), 'minute');
  if (seconds < 48 * 3600) return format.format(-Math.round(seconds / 3600), 'hour');
  return format.format(-Math.round(seconds / 86_400), 'day');
}

const KNOWN_STATUS = ['walking', 'idle', 'going_to_work', 'going_home', 'working'] as const;

/** An NPC's state in the viewer's language; one its client made up is shown as it is. */
export function statusText(n: NebulaText, status: string | null | undefined): string {
  const known = KNOWN_STATUS.find((s) => s === status);
  return known ? n(`npc.status.${known}`) : (status ?? '').replaceAll('_', ' ');
}

const KNOWN_MINERALS = ['gold', 'iron', 'cryptonite'] as const;

/** A mineral of the game in the viewer's language; a new one is shown by the game's own word. */
export function mineralText(n: NebulaText, mineral: string): string {
  const known = KNOWN_MINERALS.find((m) => m === mineral);
  return known ? n(`minerals.${known}`) : readable(mineral);
}

/** A word of the game as one reads it: `scenes/…/mini_truck.tscn` or `mini_truck`, "Mini truck". */
export function readable(id: string): string {
  const word = (id.split('/').at(-1) ?? id).replace(/\.tscn$/, '').replaceAll('_', ' ');
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/** What an object of the game is; a type Nebula does not know yet, by the game's own word. */
export function typeText(n: NebulaText, type: string): string {
  return type in en.types ? n(`types.${type as keyof typeof en.types}`) : readable(type);
}

/** A part of a vehicle, from its scene; one Nebula does not know yet, by the game's own word. */
export function partText(n: NebulaText, scene: unknown): string {
  const path = typeof scene === 'string' ? scene : '';
  const part = (path.split('/').at(-1) ?? '').replace(/\.tscn$/, '');
  return part in en.parts ? n(`parts.${part as keyof typeof en.parts}`) : readable(part);
}

/** A place for a part in a vehicle, as one says it. */
export const slotText = (n: NebulaText, slot: string): string =>
  slot in en.slots ? n(`slots.${slot as keyof typeof en.slots}`) : readable(slot);

/** A weight one reads at a glance: kilograms, then tonnes. */
export const formatMass = (kilos: number, locale: string) =>
  kilos >= 1000
    ? `${new Intl.NumberFormat(locale, { maximumFractionDigits: kilos < 10_000 ? 1 : 0 }).format(kilos / 1000)} t`
    : `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(kilos)} kg`;

/** A length of time one reads at a glance: hours, then days. */
export function hoursText(n: NebulaText, hours: number, locale: string): string {
  if (hours < 1) return n('forecast.units.minutes', { value: Math.ceil(hours * 60) });
  const [unit, value] =
    hours < 48
      ? (['hours', Math.round(hours)] as const)
      : (['days', Math.round(hours / 2.4) / 10] as const);
  return n(`forecast.units.${unit}`, { value: formatQuantity(value, locale) });
}

/** "Tue 29 Dec, 14:00", in the viewer's language and time. */
export const momentText = (iso: string, locale: string) =>
  new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));

/** A text its service gives in the languages of the game. */
export const inLanguage = (text: { en: string; fr: string }, locale: string) =>
  locale.startsWith('fr') ? text.fr : text.en;

/** How far ahead something is: `in 2 h`, or at once. */
export const delayText = (n: NebulaText, seconds: number, locale: string) =>
  seconds <= 0
    ? n('events.plan.atOnce')
    : n('events.in', { time: hoursText(n, seconds / 3600, locale) });
