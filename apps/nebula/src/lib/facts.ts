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
  /** What it calls itself, when it is not under `name`. */
  name?: string;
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
const metres = (value: number, locale: string) => `${number(value, locale)} m`;
const kmh = (perSecond: number, locale: string) =>
  `${number(Math.abs(perSecond) * 3.6, locale)} km/h`;
const energy = (joules: number, locale: string) => `${number(joules / 3.6e6, locale)} kWh`;
const percent = (value: number, locale: string) => number(value, locale, { style: 'percent' });

const withName = (name: string | undefined) => (name ? { name } : {});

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
        ['facts.width', zone_size, metres],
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
  vehicle_component: reader(z.object({ charge_j: optional }), ({ charge_j }, locale) => ({
    figures: figures(['facts.charge', charge_j, energy]).in(locale),
  })),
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
  dust_devil: reader(
    z.object({ wind_m_s: optional, height_m: optional, radius_m: optional }),
    ({ wind_m_s, height_m, radius_m }, locale) => ({
      figures: figures(
        ['facts.wind', wind_m_s, kmh],
        ['facts.height', height_m, metres],
        ['facts.width', radius_m && radius_m * 2, metres],
      ).in(locale),
    }),
  ),
  dust_wall: reader(
    z.object({ speed_m_s: optional, height_m: optional, length_m: optional }),
    ({ speed_m_s, height_m, length_m }, locale) => ({
      figures: figures(
        ['facts.speed', speed_m_s, kmh],
        ['facts.height', height_m, metres],
        ['facts.length', length_m, metres],
      ).in(locale),
    }),
  ),
  lava_flow: reader(z.object({ field_radius_m: optional }), ({ field_radius_m }, locale) => ({
    sentence: 'facts.lava',
    figures: figures(['facts.width', field_radius_m && field_radius_m * 2, metres]).in(locale),
  })),
  discovery: reader(
    z.object({
      status: z.enum(['unnamed', 'pending', 'approved', 'refused']).catch('unnamed'),
      approved_name: named,
      proposed_name: named,
    }),
    ({ status, approved_name, proposed_name }) => ({
      ...withName(approved_name ?? proposed_name),
      sentence: `facts.${status}`,
      figures: [],
    }),
  ),
  mine: reader(
    z.object({ faces: z.record(z.string(), z.unknown()).catch({}) }),
    ({ faces }, locale) => ({
      figures: figures(['facts.galleries', Object.keys(faces).length, number]).in(locale),
    }),
  ),
  vehicle_lift: reader(
    z.object({ descent_depth: optional, stop_depths: z.array(z.number()).catch([]) }),
    ({ descent_depth, stop_depths }, locale) => ({
      figures: figures(
        ['facts.depth', descent_depth, metres],
        ['facts.stops', stop_depths.length || undefined, number],
      ).in(locale),
    }),
  ),
  storage_area: reader(
    z.object({ size: z.object({ x: z.number(), y: z.number() }) }),
    (area, l) => ({
      figures: [
        { label: 'facts.yard', value: `${number(area.size.x, l)} × ${metres(area.size.y, l)}` },
      ],
    }),
  ),
  shelf: reader(z.object({ shelf_slots_occupied: z.array(z.boolean()) }), (shelf) => ({
    figures: [
      {
        label: 'facts.slots',
        value: `${shelf.shelf_slots_occupied.filter(Boolean).length} / ${shelf.shelf_slots_occupied.length}`,
      },
    ],
  })),
  ld_plan: reader(z.object({ label: named }), ({ label }) => ({ ...withName(label), figures: [] })),
  ld_volume: reader(z.object({ label: named }), ({ label }) => ({
    ...withName(label),
    figures: [],
  })),
  ld_prefab: reader(
    z.object({ label: named, items: z.array(z.unknown()).catch([]) }),
    ({ label, items }, locale) => ({
      ...withName(label),
      figures: figures(['facts.pieces', items.length, number]).in(locale),
    }),
  ),
};

/** What a thing of the game says of itself, from its saved data. */
export const factsOf = (objectType: string, data: unknown, locale: string): Facts =>
  READERS[objectType]?.(data, locale) ?? NOTHING;
