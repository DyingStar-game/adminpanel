import { z } from 'zod';
import {
  zNewLaw,
  zPostApiAdminLawsReviewBody,
  type Jurisdiction,
  type Law,
  type LawCondition,
  type LawDraft,
  type LawPower,
  type LawZone,
} from '@dyingstar-admin/contracts/law';
import type { ReviewableLaw } from './laws';

/**
 * Laws in a file (ADR 0034), to carry them from a server to another. A law is written without what
 * belongs to its server: its power, its dates, its history, whether it is in force. The zones and the
 * places it names keep their id and their name, to be found again where it goes.
 */
const FORMAT = 'dyingstar-laws';
const VERSION = 1;
export const LAW_FILE_MAX_BYTES = 1024 * 1024;
export const LAW_FILE_MAX_LAWS = 100;

/** How a condition names a zone drawn on the map. */
const ZONE_PREFIX = 'poi:';

const reference = z.object({
  type: z.enum(['zone', 'place']),
  name: z.string().max(200),
  /** The village of a zone. */
  place: z.string().max(200).optional(),
});
type Reference = z.infer<typeof reference>;

const LawFileShape = z.object({
  format: z.literal(FORMAT),
  version: z.literal(VERSION),
  names: z.record(z.string(), reference).catch({}),
  laws: z.array(z.unknown()).min(1).max(LAW_FILE_MAX_LAWS),
});

/** What the ids of the laws are on this server. */
export interface Ground {
  zones: LawZone[];
  places: Jurisdiction[];
  powers: LawPower[];
}

type Rules = Pick<LawDraft, 'conditions' | 'scope'>;

/** `conditions` with each zone they name given by `to`. */
const withZones = (conditions: LawCondition[], to: (code: string) => string): LawCondition[] =>
  conditions.map((c): LawCondition => {
    if ('of' in c) return { ...c, of: withZones(c.of, to) };
    if (!('values' in c)) return c;
    const values = c.values.map((v) => (v.startsWith(ZONE_PREFIX) ? to(v) : v));
    return { ...c, values: [...new Set(values)] };
  });

/** The zones and the places a law names, by code or id. */
export function referencesOf(law: Rules): string[] {
  const found = new Set<string>();
  withZones((law.conditions ?? []) as LawCondition[], (code) => {
    found.add(code);
    return code;
  });
  if (law.scope && law.scope.type !== 'all') law.scope.ids.forEach((id) => found.add(id));
  return [...found];
}

const isZone = (id: string) => id.startsWith(ZONE_PREFIX);

function nameOn(ground: Ground, id: string): Reference | undefined {
  const place = (placeId: string) => ground.places.find((p) => p.placeId === placeId)?.name;
  if (!isZone(id)) {
    const name = place(id) ?? ground.powers.find((p) => p.id === id)?.name;
    return name === undefined ? undefined : { type: 'place', name };
  }
  const zone = ground.zones.find((z) => z.code === id);
  return zone && { type: 'zone', name: zone.name, place: place(zone.placeId) };
}

/** The file of `laws`, ready to be written. */
export function lawsToFile(laws: Law[], ground: Ground) {
  const names = [...new Set(laws.flatMap(referencesOf))].flatMap((id) => {
    const known = nameOn(ground, id);
    return known ? [[id, known] as const] : [];
  });
  return {
    format: FORMAT,
    version: VERSION,
    names: Object.fromEntries(names),
    laws: laws.map((law) => ({
      title: law.title,
      description: law.description,
      act: law.act,
      subjects: law.subjects,
      scope: law.scope,
      conditions: law.conditions,
      exemptions: law.exemptions,
      detections: law.detections,
      graceMinutes: law.graceMinutes,
      steps: law.steps,
      memoryDays: law.memoryDays,
    })),
  };
}

const zLawInFile = zNewLaw.omit({
  authorityId: true,
  enforced: true,
  startsAt: true,
  endsAt: true,
});
export type LawInFile = z.infer<typeof zLawInFile>;

export type LawFileError = 'syntax' | 'format' | 'version' | 'tooMany';
export interface LawFile {
  names: Record<string, Reference>;
  /** Null for a law that does not read, at its place in the file. */
  laws: (LawInFile | null)[];
}

export function parseLawFile(text: string): LawFile | { error: LawFileError } {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { error: 'syntax' };
  }
  const head = z.object({ format: z.literal(FORMAT), version: z.number() }).safeParse(json);
  if (!head.success) return { error: 'format' };
  if (head.data.version !== VERSION) return { error: 'version' };
  const file = LawFileShape.safeParse(json);
  if (!file.success) {
    const many = file.error.issues.some((i) => i.code === 'too_big' && i.path[0] === 'laws');
    return { error: many ? 'tooMany' : 'format' };
  }
  return {
    names: file.data.names,
    laws: file.data.laws.map((law) => zLawInFile.safeParse(law).data ?? null),
  };
}

/** What `authorityId` governs, among which a law of a file finds its zones and places. */
const under = (ground: Ground, authorityId: string) =>
  ground.places.filter((p) => p.over.includes(authorityId));

/**
 * What a zone or a place of a file is here, under `authorityId`: itself on the same server, else the
 * only one of the same name. Undefined: somebody has to say.
 */
export function findHere(
  id: string,
  names: LawFile['names'],
  ground: Ground,
  authorityId: string,
): string | undefined {
  const places = under(ground, authorityId);
  const only = <T>(found: T[]) => (found.length === 1 ? found[0] : undefined);
  const name = Object.hasOwn(names, id) ? names[id] : undefined;
  if (isZone(id)) {
    const zones = ground.zones.filter((z) => places.some((p) => p.placeId === z.placeId));
    if (zones.some((z) => z.code === id)) return id;
    return only(
      zones.filter(
        (z) =>
          z.name === name?.name && places.find((p) => p.placeId === z.placeId)?.name === name.place,
      ),
    )?.code;
  }
  const inPower = (power: string) => places.some((p) => p.over.includes(power));
  if (places.some((p) => p.placeId === id) || inPower(id)) return id;
  const place = only(places.filter((p) => p.name === name?.name));
  return (
    place?.placeId ?? only(ground.powers.filter((p) => p.name === name?.name && inPower(p.id)))?.id
  );
}

/** The law as it is written here: a law of `authorityId`, on trial, from now on. */
export function lawFromFile(
  law: LawInFile,
  authorityId: string,
  here: (id: string) => string | undefined,
): LawDraft | null {
  if (referencesOf(law).some((id) => !here(id))) return null;
  const to = (id: string) => here(id) ?? id;
  return {
    ...law,
    authorityId,
    enforced: false,
    conditions: withZones((law.conditions ?? []) as LawCondition[], to),
    scope:
      !law.scope || law.scope.type === 'all'
        ? { type: 'all' }
        : { type: law.scope.type, ids: [...new Set(law.scope.ids.map(to))] },
  };
}

/** What `law` reviews of a draft: its rules, without its words. */
export const draftToReview = (draft: LawDraft): ReviewableLaw =>
  zPostApiAdminLawsReviewBody.parse(draft);

/** Whether a law spares somebody by id: that id belongs to the server the law was written on. */
export const sparesById = (law: LawInFile) =>
  (law.exemptions ?? []).some((e) => e.type === 'player' || e.type === 'corporation');
