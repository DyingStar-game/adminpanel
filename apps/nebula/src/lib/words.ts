import type { NebulaText } from '~/i18n';

/** "3 min ago", in the viewer's language. */
export function ago(iso: string, locale: string, now = Date.now()): string {
  const seconds = Math.round((now - Date.parse(iso)) / 1000);
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' });
  if (seconds < 60) return format.format(-Math.max(0, seconds), 'second');
  if (seconds < 3600) return format.format(-Math.round(seconds / 60), 'minute');
  return format.format(-Math.round(seconds / 3600), 'hour');
}

const KNOWN_STATUS = ['walking', 'idle', 'going_to_work', 'going_home', 'working'] as const;

/** An NPC's state in the viewer's language; one its client made up is shown as it is. */
export function statusText(n: NebulaText, status: string | null | undefined): string {
  const known = KNOWN_STATUS.find((s) => s === status);
  return known ? n(`npc.status.${known}`) : (status ?? '').replaceAll('_', ' ');
}

/** A weight one reads at a glance: kilograms, then tonnes. */
export const formatMass = (kilos: number, locale: string) =>
  kilos >= 1000
    ? `${new Intl.NumberFormat(locale, { maximumFractionDigits: kilos < 10_000 ? 1 : 0 }).format(kilos / 1000)} t`
    : `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(kilos)} kg`;
