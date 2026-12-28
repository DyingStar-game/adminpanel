import { z } from 'zod';
import {
  zNewLaw,
  zPostApiAdminLawsPreviewBody,
  zPostApiAdminLawsReviewBody,
  type Law,
  type LawAmendment,
  type LawCatalogue,
  type LawComparison,
  type LawCondition,
  type LawConditionGroup,
  type LawDraft,
  type LawSanction,
  type Offence,
} from '@dyingstar-admin/contracts/law';

/** Tabs of the Laws section (ADR 0034). */
export const LAW_TABS = ['laws', 'offences', 'authorizations', 'zones'] as const;
export const LAWS_PAGE_SIZE = 20;

export const OFFENCE_STATUSES = [
  'open',
  'settled',
  'observed',
  'dropped',
  'pardoned',
] as const satisfies readonly Offence['status'][];

const optionalId = z.guid().optional().catch(undefined);

/** Laws section state carried by the URL: the tab, the power and status filtered on, the page. */
export const LawsSearchSchema = z.object({
  tab: z.enum(LAW_TABS).catch('laws').default('laws'),
  authority: optionalId,
  status: z.enum(OFFENCE_STATUSES).optional().catch(undefined),
  player: optionalId,
  page: z.coerce.number().int().min(1).catch(1).default(1),
});
export type LawsSearch = z.infer<typeof LawsSearchSchema>;

/** What a new law starts from: a ready-made one, or another law copied. */
export const LawNewSearchSchema = z.object({ from: optionalId });

/** Who a law may bear on. */
export const LAW_SUBJECTS = ['player', 'npc'] as const;

export type LawState = 'inForce' | 'trial' | 'announced' | 'ended' | 'repealed';

/** Where a version of a law stands. */
export function lawState(
  law: Pick<Law, 'startsAt' | 'endsAt' | 'enforced' | 'repealedBy'>,
  now = Date.now(),
): LawState {
  if (law.endsAt && Date.parse(law.endsAt) <= now) return law.repealedBy ? 'repealed' : 'ended';
  if (Date.parse(law.startsAt) > now) return 'announced';
  return law.enforced ? 'inForce' : 'trial';
}

const OPS = ['at_least', 'at_most', 'between', 'one_of', 'none_of'] as const;
export type ConditionOp = (typeof OPS)[number];
/** The comparisons that suit an attribute: numbers are compared, texts are listed. */
export const opsOf = (type: 'number' | 'text'): ConditionOp[] =>
  type === 'text' ? ['one_of', 'none_of'] : ['at_least', 'at_most', 'between'];

export type FormError =
  | 'required'
  | 'tooLong'
  | 'number'
  | 'wholeNumber'
  | 'choosePlace'
  | 'conditionNeeded'
  | 'fineOfNothing'
  | 'fineTooHigh'
  | 'emptyGroup'
  | 'past'
  | 'endBeforeStart';

/** A sanction in credits: a fine, or the reward of a good deed. */
export const isCredits = <T extends { type: string }>(s: T): s is T & { type: 'fine' | 'reward' } =>
  s.type === 'fine' || s.type === 'reward';

/** What an act can earn: rewards when it does good, punishments otherwise. */
export const sanctionTypesOf = (good: boolean | undefined) =>
  good ? (['reward', 'praise'] as const) : (['warning', 'fine', 'standing'] as const);

/** An empty number input reads as NaN: allowed where the rule does not use the field. */
const input = z.number().or(z.nan());
const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, 'tooLong' satisfies FormError);
const whole = (min: number, max: number) =>
  z
    .number('number' satisfies FormError)
    .int('wholeNumber' satisfies FormError)
    .min(min, 'number' satisfies FormError)
    .max(max, 'number' satisfies FormError);

const conditionRow = z.object({
  attribute: z.string(),
  op: z.enum(OPS),
  value: input,
  /** The measure `value` is worked out from (`times` it, plus `value`); empty: `value` is a number. */
  than: z.string(),
  times: input,
  from: input,
  to: input,
  values: z.array(z.string()),
});
export type ConditionRow = z.infer<typeof conditionRow>;

export const GROUP_OPS = ['any', 'all', 'none'] as const;
export type GroupOp = LawConditionGroup['op'];
export interface ConditionGroupRow {
  op: GroupOp;
  of: ConditionNode[];
}
export type ConditionNode = ConditionRow | ConditionGroupRow;
export const isGroupRow = (node: ConditionNode): node is ConditionGroupRow => 'of' in node;

const conditionNode: z.ZodType<ConditionNode, ConditionNode> = z.lazy(() =>
  z.union([conditionRow, z.object({ op: z.enum(GROUP_OPS), of: z.array(conditionNode) })]),
);
/** What `law` allows (`src/rules.ts`): groups within groups, and conditions side by side. */
export const MAX_GROUP_DEPTH = 4;
export const MAX_SIDE_BY_SIDE = 10;
const sanctionRow = z.object({
  type: z.enum(['warning', 'fine', 'standing', 'reward', 'praise']),
  amount: input,
  /** The measure a fine or a reward grows with; empty for a fixed one. */
  per: z.string(),
  rate: input,
  above: input,
  domain: z.string(),
  points: input,
});
const exemptionRow = z.object({
  type: z.enum(['authorization', 'member', 'corporation', 'player', 'standing']),
  code: z.string(),
  id: z.string(),
  domain: z.string(),
  min: input,
});

/** The title and the text of a law in one language; both empty: not translated. */
const wordsRow = z.object({
  title: text(80).optional(),
  description: text(1000).optional(),
});

const LawFormShape = z.object({
  authorityId: z.guid('required' satisfies FormError),
  act: zNewLaw.shape.act,
  /** Who it bears on: the players, the simulated citizens. */
  subjects: z.array(z.enum(LAW_SUBJECTS)).min(1, 'required' satisfies FormError),
  /** By language code. */
  words: z.record(z.string(), wordsRow),
  scope: z.enum(['all', 'only', 'except']),
  places: z.array(z.string()),
  conditions: z.array(conditionNode).max(MAX_SIDE_BY_SIDE),
  exemptions: z.array(exemptionRow).max(20),
  detections: z.array(z.enum(['auto', 'guard'])).min(1, 'required' satisfies FormError),
  graceMinutes: whole(0, 10_080),
  steps: z
    .array(z.object({ sanctions: z.array(sanctionRow).min(1).max(5) }))
    .min(1)
    .max(10),
  memoryDays: whole(1, 365),
  enforced: z.boolean(),
  /** `datetime-local` values, in the viewer's time zone; empty: now, and until repealed. */
  startsAt: z.string(),
  endsAt: z.string(),
});
export type LawForm = z.infer<typeof LawFormShape>;
export type SanctionRow = LawForm['steps'][number]['sanctions'][number];
export type ExemptionRow = LawForm['exemptions'][number];

/**
 * The form of a law, with the rules `law` checks (`src/rules.ts` › `problemsOf`), so a mistake shows
 * by its field. `law` stays the judge.
 */
export const lawFormSchema = (catalogue: LawCatalogue) =>
  LawFormShape.superRefine((form, ctx) => {
    const refuse = (path: (string | number)[], message: FormError) =>
      ctx.addIssue({ code: 'custom', path, message });
    const number = (path: (string | number)[], value: number, min = -Infinity) => {
      if (!(value >= min)) refuse(path, 'number');
    };
    if (form.scope !== 'all' && form.places.length === 0) refuse(['places'], 'choosePlace');
    if (catalogue.acts[form.act]?.common && form.conditions.length === 0) {
      refuse(['conditions'], 'conditionNeeded');
    }
    // One language is enough; one begun is finished.
    const begun = Object.keys(form.words).filter((l) => !untranslated(form.words, l));
    for (const language of begun.length > 0 ? begun : catalogue.languages) {
      for (const part of ['title', 'description'] as const) {
        if (!form.words[language]?.[part]) refuse(['words', language, part], 'required');
      }
    }
    const checkCondition = (c: ConditionNode, path: (string | number)[]) => {
      if (isGroupRow(c)) {
        if (c.of.length === 0) refuse([...path, 'of'], 'emptyGroup');
        c.of.forEach((inner, i) => checkCondition(inner, [...path, 'of', i]));
        return;
      }
      const at = (field: keyof ConditionRow) => [...path, field];
      if (c.op === 'one_of' || c.op === 'none_of') {
        if (c.values.length === 0) refuse(at('values'), 'required');
      } else if (c.op === 'between') {
        number(at('from'), c.from);
        number(at('to'), c.to);
      } else {
        number(at('value'), c.value);
        if (c.than) number(at('times'), c.times);
      }
    };
    form.conditions.forEach((c, i) => checkCondition(c, ['conditions', i]));
    form.exemptions.forEach((e, i) => {
      const at = (field: keyof ExemptionRow) => ['exemptions', i, field];
      if (e.type === 'authorization' && !e.code.trim()) refuse(at('code'), 'required');
      if ((e.type === 'corporation' || e.type === 'player') && !z.guid().safeParse(e.id).success) {
        refuse(at('id'), 'required');
      }
      if (e.type === 'standing' && !Number.isInteger(e.min)) refuse(at('min'), 'wholeNumber');
    });
    form.steps.forEach(({ sanctions }, step) => {
      let fixed = 0;
      sanctions.forEach((s, i) => {
        const at = (field: keyof SanctionRow) => ['steps', step, 'sanctions', i, field];
        if (
          (s.type === 'standing' || s.type === 'praise') &&
          !(Number.isInteger(s.points) && s.points >= 1)
        ) {
          refuse(at('points'), 'wholeNumber');
        }
        if (!isCredits(s)) return;
        if (!Number.isInteger(s.amount) || s.amount < 0) refuse(at('amount'), 'wholeNumber');
        else if (!s.per && s.amount === 0) refuse(at('amount'), 'fineOfNothing');
        else {
          fixed += s.amount;
          if (fixed > catalogue.maxFine) refuse(at('amount'), 'fineTooHigh');
        }
        if (s.per) {
          number(at('rate'), s.rate, Number.MIN_VALUE);
          number(at('above'), s.above, 0);
        }
      });
    });
    const starts = form.startsAt ? Date.parse(form.startsAt) : Date.now();
    if (form.startsAt && starts < Date.now()) refuse(['startsAt'], 'past');
    if (form.endsAt && Date.parse(form.endsAt) <= starts) refuse(['endsAt'], 'endBeforeStart');
  });

const conditionOf = (c: ConditionNode): LawCondition => {
  if (isGroupRow(c)) return { op: c.op, of: c.of.map(conditionOf) };
  if (c.op === 'one_of' || c.op === 'none_of') {
    return { attribute: c.attribute, op: c.op, values: c.values };
  }
  if (c.op === 'between') return { attribute: c.attribute, op: c.op, from: c.from, to: c.to };
  const value = c.than ? { attribute: c.than, times: c.times, plus: c.value } : c.value;
  return { attribute: c.attribute, op: c.op, value };
};

type StandingDomain = Extract<LawSanction, { type: 'standing' }>['domain'];

const sanctionOf = (s: SanctionRow): LawSanction => {
  if (s.type === 'warning') return { type: 'warning' };
  if (s.type === 'standing' || s.type === 'praise') {
    return { type: s.type, domain: s.domain as StandingDomain, points: s.points };
  }
  return s.per
    ? { type: s.type, amount: s.amount, per: { attribute: s.per, rate: s.rate, above: s.above } }
    : { type: s.type, amount: s.amount };
};

const exemptionOf = (e: ExemptionRow): NonNullable<LawDraft['exemptions']>[number] => {
  switch (e.type) {
    case 'authorization':
      return { type: 'authorization', code: e.code.trim() };
    case 'member':
      return { type: 'member' };
    case 'standing':
      return { type: 'standing', domain: e.domain as StandingDomain, min: e.min };
    default:
      return { type: e.type, id: e.id };
  }
};

const instant = (local: string) => new Date(local).toISOString();

/** What `law` is sent for a new law. */
export const lawToCreate = (form: LawForm): LawDraft => ({
  authorityId: form.authorityId,
  act: form.act,
  subjects: form.subjects,
  scope: form.scope === 'all' ? { type: 'all' } : { type: form.scope, ids: form.places },
  conditions: form.conditions.map(conditionOf),
  exemptions: form.exemptions.map(exemptionOf),
  detections: form.detections,
  graceMinutes: form.graceMinutes,
  steps: form.steps.map(({ sanctions }) => sanctions.map(sanctionOf)),
  memoryDays: form.memoryDays,
  enforced: form.enforced,
  title: wordsOf(form, 'title'),
  description: wordsOf(form, 'description'),
  ...(form.startsAt ? { startsAt: instant(form.startsAt) } : {}),
  endsAt: form.endsAt ? instant(form.endsAt) : null,
});

/** What an amendment changes: the fields that differ from the law as its form showed it. */
export function lawChange(law: Law, form: LawForm): LawAmendment {
  const before = lawToCreate(lawToForm(law));
  return Object.fromEntries(
    Object.entries(lawToCreate(form)).filter(
      ([key, value]) =>
        // Neither can change: it would be another law.
        key !== 'authorityId' &&
        key !== 'act' &&
        JSON.stringify(value) !== JSON.stringify(before[key as keyof LawDraft]),
    ),
  ) as LawAmendment;
}

/** The rules being written, ready to try; null while they do not read. */
export function rulesToTry(form: LawForm) {
  const parsed = zPostApiAdminLawsPreviewBody.omit({ measures: true, repeat: true }).safeParse({
    act: form.act,
    conditions: form.conditions.map(conditionOf),
    steps: form.steps.map(({ sanctions }) => sanctions.map(sanctionOf)),
    graceMinutes: form.graceMinutes,
  });
  return parsed.success ? parsed.data : null;
}
export type TryableRules = NonNullable<ReturnType<typeof rulesToTry>>;

/** The law being written, ready to be reviewed beside the others; null while it does not read. */
export function lawToReview(form: LawForm, lineId?: string) {
  const { subjects, scope, conditions, exemptions, detections, graceMinutes, steps } = lawToCreate({
    ...form,
    startsAt: '',
    endsAt: '',
  });
  const date = (local: string) => (local && !isNaN(Date.parse(local)) ? instant(local) : undefined);
  const parsed = zPostApiAdminLawsReviewBody.safeParse({
    authorityId: form.authorityId,
    act: form.act,
    subjects,
    scope,
    conditions,
    exemptions,
    detections,
    graceMinutes,
    steps,
    startsAt: date(form.startsAt),
    endsAt: date(form.endsAt) ?? null,
    lineId,
  });
  return parsed.success ? parsed.data : null;
}
export type ReviewableLaw = NonNullable<ReturnType<typeof lawToReview>>;

export const newCondition = (attribute: string, type: 'number' | 'text'): ConditionRow => ({
  attribute,
  op: type === 'text' ? 'one_of' : 'at_least',
  value: NaN,
  than: '',
  times: 1,
  from: NaN,
  to: NaN,
  values: [],
});
/** The rows of a condition as the form edits it. */
const conditionToRow = (c: LawCondition): ConditionNode => {
  if ('of' in c) return { op: c.op, of: c.of.map(conditionToRow) };
  const row = newCondition(c.attribute, 'text');
  if ((c.op === 'at_least' || c.op === 'at_most') && typeof c.value === 'object') {
    const { attribute, times = 1, plus = 0 } = c.value;
    return { ...row, op: c.op, than: attribute, times, value: plus };
  }
  return { ...row, ...(c as Exclude<LawComparison, { value: object }>) } as ConditionRow;
};

/** `nodes` without the comparisons on what is not in `known`, nor the groups left empty. */
export const keepKnown = (nodes: ConditionNode[], known: object): ConditionNode[] =>
  nodes.flatMap((node): ConditionNode[] => {
    if (!isGroupRow(node)) {
      return node.attribute in known && (!node.than || node.than in known) ? [node] : [];
    }
    const of = keepKnown(node.of, known);
    return of.length > 0 ? [{ ...node, of }] : [];
  });

/** The zones the conditions of a law name. */
export const valuesUsed = (conditions: LawCondition[], attribute: string): string[] => [
  ...new Set(
    conditions.flatMap((c): string[] =>
      'of' in c
        ? valuesUsed(c.of, attribute)
        : 'values' in c && c.attribute === attribute
          ? c.values
          : [],
    ),
  ),
];

/** Every measure the rules of a law look at. */
export function attributesUsed(rules: Pick<TryableRules, 'conditions' | 'steps'>): Set<string> {
  const used = new Set<string>();
  const look = (c: LawCondition): void => {
    if ('of' in c) return c.of.forEach(look);
    used.add(c.attribute);
    if ((c.op === 'at_least' || c.op === 'at_most') && typeof c.value === 'object') {
      used.add(c.value.attribute);
    }
  };
  (rules.conditions as LawCondition[] | undefined)?.forEach(look);
  for (const s of rules.steps.flat()) if (isCredits(s) && s.per) used.add(s.per.attribute);
  return used;
}

export const newSanction = (fields: Partial<SanctionRow> = {}): SanctionRow => ({
  type: 'warning',
  amount: 100,
  per: '',
  rate: 1,
  above: 0,
  domain: 'divers',
  points: 1,
  ...fields,
});
export const newExemption = (fields: Partial<ExemptionRow> = {}): ExemptionRow => ({
  type: 'authorization',
  code: '',
  id: '',
  domain: 'divers',
  min: 0,
  ...fields,
});

/** Whether a law has no words yet in a language. */
export const untranslated = (words: LawForm['words'], language: string) =>
  !words[language]?.title?.trim() && !words[language]?.description?.trim();

const wordsOf = (form: LawForm, part: 'title' | 'description'): Record<string, string> =>
  Object.fromEntries(
    Object.entries(form.words).flatMap(([language, words]) => {
      const written = words[part]?.trim();
      return written ? [[language, written]] : [];
    }),
  );

/** An instant as a `datetime-local` input reads it, in the viewer's time zone. */
export function localInput(iso: string): string {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

/** A law in its form. A new version starts now unless said otherwise: `startsAt` stays empty. */
export const lawToForm = (law: Law): LawForm => ({
  authorityId: law.authorityId,
  act: law.act,
  subjects: law.subjects,
  words: Object.fromEntries(
    [...new Set([...Object.keys(law.title), ...Object.keys(law.description)])].map((language) => [
      language,
      { title: law.title[language] ?? '', description: law.description[language] ?? '' },
    ]),
  ),
  scope: law.scope.type,
  places: law.scope.type === 'all' ? [] : law.scope.ids,
  conditions: (law.conditions as LawCondition[]).map(conditionToRow),
  exemptions: law.exemptions.map((e) => newExemption(e)),
  detections: law.detections,
  graceMinutes: law.graceMinutes,
  steps: law.steps.map((step) => ({
    sanctions: step.map((s) =>
      isCredits(s)
        ? newSanction({
            type: s.type,
            amount: s.amount,
            ...(s.per ? { per: s.per.attribute, rate: s.per.rate, above: s.per.above } : {}),
          })
        : newSanction(s),
    ),
  })),
  memoryDays: law.memoryDays,
  enforced: law.enforced,
  startsAt: '',
  endsAt: law.endsAt ? localInput(law.endsAt) : '',
});

export const emptyLaw = (authorityId = ''): LawForm => ({
  authorityId,
  act: 'parking',
  subjects: ['player'],
  words: {},
  scope: 'all',
  places: [],
  conditions: [],
  exemptions: [],
  detections: ['auto'],
  graceMinutes: 0,
  steps: [{ sanctions: [newSanction()] }],
  memoryDays: 30,
  enforced: false,
  startsAt: '',
  endsAt: '',
});
