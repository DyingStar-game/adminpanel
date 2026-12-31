import { describe, expect, it } from 'vitest';
import { en } from '~/i18n/en';
import { fr } from '~/i18n/fr';
import { fromHash, toHash } from './view';

describe('the address of a view', () => {
  it('reads back what it wrote', () => {
    const view = {
      bodyId: 'planet',
      subject: 'npcs',
      selection: { kind: 'npc', id: 'n1' },
    } as const;
    expect(toHash(view)).toBe('planet/npcs/npc:n1');
    expect(fromHash('#planet/npcs/npc:n1')).toMatchObject(view);
  });

  it('is empty on the system, and survives a broken one', () => {
    expect(toHash({ bodyId: null, subject: 'npcs', selection: null })).toBe('');
    expect(fromHash('')).toEqual({});
    expect(fromHash('#planet/nothing')).toEqual({ bodyId: 'planet' });
  });
});

const keys = (value: object, path = ''): string[] =>
  Object.entries(value).flatMap(([k, v]) =>
    typeof v === 'string' ? [`${path}${k}`] : keys(v as object, `${path}${k}.`),
  );

it('has the same texts and values in both languages', () => {
  expect(keys(fr)).toEqual(keys(en));
  const values = (texts: object) =>
    JSON.stringify(texts)
      .match(/{{\w+}}/g)
      ?.sort();
  expect(values(fr)).toEqual(values(en));
});
