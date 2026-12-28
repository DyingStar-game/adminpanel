import { describe, expect, it } from 'vitest';
import { createLawDataset, lawIds, simulationIds } from '@dyingstar-admin/testing';
import type { Law } from '@dyingstar-admin/contracts/law';
import {
  findHere,
  lawFromFile,
  lawsToFile,
  parseLawFile,
  referencesOf,
  type Ground,
  type LawFile,
} from './lawFile';

/** The nth of a list that has it. */
const nth = <T>(list: T[], n = 0): NonNullable<T> => {
  const item = list[n];
  if (item === undefined || item === null) throw new Error(`nothing at ${n}`);
  return item;
};

const data = createLawDataset();
const ground: Ground = {
  zones: data.zones.items,
  places: data.jurisdictions,
  powers: data.powers,
};
const square = `poi:${lawIds.square}`;
const law: Law = {
  ...nth(data.laws),
  scope: { type: 'only', ids: [simulationIds.m0002] },
  conditions: [
    { op: 'none', of: [{ attribute: 'zone', op: 'one_of', values: [square, 'depot'] }] },
  ],
};
const read = (text: string) => parseLawFile(text) as LawFile;
const file = () => read(JSON.stringify(lawsToFile([law], ground)));

/** The same village and zone on another server: other ids. */
const PLACE = '11111111-1111-4111-8111-111111111111';
const ZONE = '22222222-2222-4222-8222-222222222222';
const POWER = '33333333-3333-4333-8333-333333333333';
const elsewhere: Ground = {
  zones: [{ ...nth(data.zones.items), id: ZONE, code: `poi:${ZONE}`, placeId: PLACE }],
  places: [{ ...nth(data.jurisdictions, 1), placeId: PLACE, authorityId: POWER, over: [POWER] }],
  powers: [],
};

describe('a file of laws', () => {
  it('leaves out what belongs to the server, and names the zones and places', () => {
    const written = lawsToFile([law], ground);
    for (const key of ['id', 'lineId', 'authorityId', 'enforced', 'startsAt', 'createdBy']) {
      expect(written.laws[0]).not.toHaveProperty(key);
    }
    expect(written.names).toEqual({
      [square]: { type: 'zone', name: 'Market square', place: 'M0002' },
      [simulationIds.m0002]: { type: 'place', name: 'M0002' },
    });
  });

  it('comes back the same on its server, on trial', () => {
    const { names, laws } = file();
    const draft = lawFromFile(nth(laws), simulationIds.ares, (id) =>
      findHere(id, names, ground, simulationIds.ares),
    );
    expect(draft).toMatchObject({
      authorityId: simulationIds.ares,
      enforced: false,
      scope: law.scope,
      conditions: law.conditions,
      steps: law.steps,
    });
  });

  it('finds zones and places again by name on another server', () => {
    const { names, laws } = file();
    const draft = lawFromFile(nth(laws), POWER, (id) => findHere(id, names, elsewhere, POWER));
    expect(draft?.scope).toEqual({ type: 'only', ids: [PLACE] });
    expect(draft && referencesOf(draft)).toEqual([`poi:${ZONE}`, PLACE]);
    expect(JSON.stringify(draft)).toContain('"depot"');
  });

  it('asks when a name is not there, or is there twice', () => {
    const { names, laws } = file();
    const twice = {
      ...elsewhere,
      zones: [nth(elsewhere.zones), { ...nth(elsewhere.zones), code: 'poi:x' }],
    };
    expect(findHere(square, names, twice, POWER)).toBeUndefined();
    expect(findHere(square, {}, elsewhere, POWER)).toBeUndefined();
    expect(lawFromFile(nth(laws), POWER, () => undefined)).toBeNull();
  });

  it('does not find what the power does not govern', () => {
    const { names } = file();
    expect(findHere(square, names, ground, POWER)).toBeUndefined();
    expect(findHere(simulationIds.c0001, names, ground, lawIds.country)).toBeUndefined();
  });

  it('says what is wrong with a file', () => {
    const written = lawsToFile([law], ground);
    const error = (value: unknown) => parseLawFile(JSON.stringify(value));
    expect(parseLawFile('{')).toEqual({ error: 'syntax' });
    expect(error([law])).toEqual({ error: 'format' });
    expect(error({ ...written, version: 2 })).toEqual({ error: 'version' });
    expect(error({ ...written, laws: [] })).toEqual({ error: 'format' });
    expect(error({ ...written, laws: Array(101).fill(written.laws[0]) })).toEqual({
      error: 'tooMany',
    });
    expect(
      read(JSON.stringify({ ...written, laws: [{ act: 'flying' }, ...written.laws] })).laws,
    ).toEqual([null, expect.objectContaining({ act: 'parking' })]);
  });

  it('never brings a law in force, nor dates, whatever the file says', () => {
    const written = lawsToFile([law], ground);
    const forged = { ...written.laws[0], enforced: true, startsAt: '2020-01-01T00:00:00.000Z' };
    const { laws } = read(JSON.stringify({ ...written, laws: [forged] }));
    const draft = lawFromFile(nth(laws), simulationIds.ares, (id) => id);
    expect(draft?.enforced).toBe(false);
    expect(draft).not.toHaveProperty('startsAt');
  });
});
