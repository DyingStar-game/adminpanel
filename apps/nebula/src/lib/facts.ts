import { z } from 'zod';
import type { NebulaKey } from '~/i18n';
import { formatMass } from './words';

/** One figure of a sheet. */
export interface Fact {
  label: NebulaKey;
  value: string;
}
interface Facts {
  /** At most three: a sheet is read at a glance. */
  figures: Fact[];
  /** How it is, in a sentence. */
  sentence?: NebulaKey;
  /** The mineral it is about, by the game's id: the sheet names it. */
  mineral?: string;
}

type Reader = (data: unknown, locale: string) => Facts;
const NOTHING: Facts = { figures: [] };

/** Reads what the game saved; anything it no longer writes that way is left out. */
const reader =
  <T>(schema: z.ZodType<T>, facts: (data: T, locale: string) => Facts): Reader =>
  (data, locale) => {
    const read = schema.safeParse(data);
    return read.success ? facts(read.data, locale) : NOTHING;
  };
const optional = z.number().optional().catch(undefined);
const named = z.string().min(1).optional().catch(undefined);
const number = (value: number, locale: string, style?: Intl.NumberFormatOptions) =>
  new Intl.NumberFormat(locale, { maximumFractionDigits: 0, ...style }).format(value);
const percent = (value: number, locale: string) => number(value, locale, { style: 'percent' });

/** Keeps the figures the game gave a number for. */
const figures = (
  ...rows: [NebulaKey, number | undefined, (value: number, locale: string) => string][]
) => ({
  in: (locale: string): Fact[] =>
    rows.flatMap(([label, value, format]) =>
      value === undefined ? [] : [{ label, value: format(value, locale) }],
    ),
});

/** What each type has to say. One more type is one more entry. */
const READERS: Record<string, Reader | undefined> = {
  miningrock: reader(
    z.object({
      mineral_id: named,
      weight: optional,
      fractures: z.array(z.object({ fractured: z.boolean() })).catch([]),
    }),
    ({ mineral_id, weight, fractures }, locale) => ({
      ...(mineral_id ? { mineral: mineral_id } : {}),
      figures: [
        ...figures(['facts.mass', weight, formatMass]).in(locale),
        ...(fractures.length
          ? [
              {
                label: 'facts.fractures' as const,
                value: `${fractures.filter((f) => f.fractured).length} / ${fractures.length}`,
              },
            ]
          : []),
      ],
    }),
  ),
  miningzone: reader(
    z.object({ mineral_id: named, richness: optional, rock_count: optional, zone_size: optional }),
    ({ mineral_id, richness, rock_count, zone_size }, locale) => ({
      ...(mineral_id ? { mineral: mineral_id } : {}),
      figures: figures(
        ['facts.richness', richness, percent],
        ['facts.rocks', rock_count, number],
        ['facts.width', zone_size, (metres, l) => `${number(metres, l)} m`],
      ).in(locale),
    }),
  ),
  vehicle: reader(
    z.object({
      speed: optional,
      cargo_mass: optional,
      odometer_km: optional,
      pilot_uuid: named,
    }),
    ({ speed, cargo_mass, odometer_km, pilot_uuid }, locale) => ({
      sentence: pilot_uuid ? 'facts.driven' : 'facts.parked',
      figures: figures(
        ['facts.speed', speed, (kmh, l) => `${number(Math.abs(kmh), l)} km/h`],
        ['facts.cargo', cargo_mass, formatMass],
        ['facts.odometer', odometer_km, (km, l) => `${number(km, l)} km`],
      ).in(locale),
    }),
  ),
  crate_container: reader(
    z.object({
      content: z
        .object({ mineral: named, mass_kg: optional, purity: optional, units: optional })
        .optional()
        .catch(undefined),
    }),
    ({ content }, locale) => ({
      ...(content?.mineral ? { mineral: content.mineral } : {}),
      figures: figures(
        ['facts.mass', content?.mass_kg, formatMass],
        ['facts.purity', content?.purity, percent],
      ).in(locale),
    }),
  ),
};

/** What a thing of the game says of itself, from its saved data. */
export const factsOf = (objectType: string, data: unknown, locale: string): Facts =>
  READERS[objectType]?.(data, locale) ?? NOTHING;
