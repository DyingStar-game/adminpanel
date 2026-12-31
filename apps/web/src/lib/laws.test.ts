import { describe, expect, it } from 'vitest';
import { zNewLaw, type Law } from '@dyingstar-admin/contracts/law';
import {
  createLawCatalogue,
  createLawDataset,
  lawIds,
  simulationIds,
} from '@dyingstar-admin/testing';
import {
  attributesUsed,
  emptyLaw,
  keepKnown,
  lawChange,
  lawFormSchema,
  lawToCreate,
  lawToForm,
  lawToReview,
  newCondition,
  newExemption,
  newSanction,
  rulesToTry,
  type LawForm,
} from './laws';
import { LAW_TEMPLATES, lawFromTemplate } from './lawTemplates';

const catalogue = createLawCatalogue();
const schema = lawFormSchema(catalogue);
const law = (id: string) => {
  const found = createLawDataset().laws.find((l) => l.id === id);
  if (!found) throw new Error(`No fixture law ${id}`);
  return found;
};
const filled = (fields: Partial<LawForm> = {}): LawForm => ({
  ...emptyLaw(simulationIds.ares),
  words: { en: { title: 'A', description: 'B' } },
  ...fields,
});
/** The errors of a form, `path: code`. */
const errors = (fields: Partial<LawForm>) =>
  schema
    .safeParse(filled(fields))
    .error?.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`) ?? [];

describe('laws form (ADR 0034)', () => {
  it.each(LAW_TEMPLATES)('the ready-made law %s can be written as it is, on trial', (name) => {
    const form = lawFromTemplate(name, simulationIds.ares);
    expect(schema.safeParse(form).error).toBeUndefined();
    const draft = lawToCreate(form);
    expect(zNewLaw.safeParse(draft).error).toBeUndefined();
    expect(draft.enforced).toBe(false);
    const known = catalogue.acts[draft.act]?.attributes ?? {};
    for (const name of attributesUsed(draft)) expect(known).toHaveProperty(name);
  });

  it('reads a law and writes it back unchanged', () => {
    for (const id of [lawIds.parking, lawIds.damage]) {
      const before = law(id);
      expect(lawToCreate(lawToForm(before))).toEqual({
        authorityId: before.authorityId,
        act: before.act,
        subjects: before.subjects,
        scope: before.scope,
        conditions: before.conditions,
        exemptions: before.exemptions,
        detections: before.detections,
        graceMinutes: before.graceMinutes,
        steps: before.steps,
        memoryDays: before.memoryDays,
        enforced: before.enforced,
        title: before.title,
        description: before.description,
        endsAt: null,
      });
    }
  });

  it('reads groups and worked out values, and writes them back unchanged', () => {
    const conditions: Law['conditions'] = [
      { attribute: 'cost', op: 'at_least', value: { attribute: 'balance', times: 0.1, plus: 0 } },
      {
        op: 'any',
        of: [
          { attribute: 'member', op: 'one_of', values: ['no'] },
          { op: 'none', of: [{ attribute: 'cost', op: 'at_most', value: 50 }] },
        ],
      },
    ];
    const form = lawToForm({ ...law(lawIds.damage), conditions });
    expect(schema.safeParse(form).error).toBeUndefined();
    expect(lawToCreate(form).conditions).toEqual(conditions);
    expect(lawToReview(form, lawIds.damageLine)).toMatchObject({ lineId: lawIds.damageLine });
    // Another act: what it does not measure goes, and the groups it leaves empty.
    expect(keepKnown(form.conditions, { member: {} })).toMatchObject([
      { op: 'any', of: [{ attribute: 'member' }] },
    ]);
    expect(errors({ conditions: [{ op: 'any', of: [] }] })).toEqual([
      'conditions.0.of: emptyGroup',
    ]);
  });

  it('sends only what an amendment changes', () => {
    const before = { ...law(lawIds.parking), endsAt: '2999-01-01T10:20:30.000Z' };
    expect(lawChange(before, lawToForm(before))).toEqual({});
    expect(lawChange(before, { ...lawToForm(before), memoryDays: 7, scope: 'all' })).toEqual({
      memoryDays: 7,
    });
    expect(lawChange(before, { ...lawToForm(before), endsAt: '' })).toEqual({ endsAt: null });
  });

  it('refuses by its field what law would refuse', () => {
    expect(errors({})).toEqual([]);
    expect(errors({ act: 'presence' })).toEqual(['conditions: conditionNeeded']);
    expect(errors({ scope: 'only' })).toEqual(['places: choosePlace']);
    expect(errors({ words: { fr: { title: 'x', description: ' ' } } })).toEqual([
      'words.fr.description: required',
    ]);
    expect(errors({ graceMinutes: NaN })).toEqual(['graceMinutes: number']);
    expect(errors({ startsAt: '2020-01-01T00:00' })).toEqual(['startsAt: past']);
    expect(errors({ endsAt: '2020-01-01T00:00' })).toEqual(['endsAt: endBeforeStart']);
    expect(
      errors({ conditions: [newCondition('hour', 'number'), newCondition('zone', 'text')] }),
    ).toEqual(['conditions.0.value: number', 'conditions.1.values: required']);
    expect(
      errors({ exemptions: [newExemption(), newExemption({ type: 'player', id: 'nova' })] }),
    ).toEqual(['exemptions.0.code: required', 'exemptions.1.id: required']);
    const step = (...sanctions: Parameters<typeof newSanction>[0][]) => ({
      steps: [{ sanctions: sanctions.map((s) => newSanction(s)) }],
    });
    expect(errors(step({ type: 'fine', amount: 0 }))).toEqual([
      'steps.0.sanctions.0.amount: fineOfNothing',
    ]);
    // The fines of a step add up.
    expect(
      errors(step({ type: 'fine', amount: 60_000 }, { type: 'fine', amount: 60_000 })),
    ).toEqual(['steps.0.sanctions.1.amount: fineTooHigh']);
    expect(errors(step({ type: 'fine', amount: 0, per: 'hour', rate: 0 }))).toEqual([
      'steps.0.sanctions.0.rate: number',
    ]);
  });

  it('gives rules to try as soon as they read, whatever the texts', () => {
    expect(rulesToTry(emptyLaw())).toMatchObject({
      act: 'parking',
      steps: [[{ type: 'warning' }]],
    });
    expect(rulesToTry(filled({ conditions: [newCondition('hour', 'number')] }))).toBeNull();
  });
});
