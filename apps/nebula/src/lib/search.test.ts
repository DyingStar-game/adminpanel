import { describe, expect, it } from 'vitest';
import { find, type Finding } from './search';

const finding = (label: string, group: Finding['group'] = 'places', hint = ''): Finding => ({
  id: label,
  group,
  label,
  hint,
});

describe('find', () => {
  it('ignores case and accents, and puts the closest name first', () => {
    const known = [finding('Grand Dépôt'), finding('Dépôt du Nord'), finding('dépôt')];
    expect(find(known, ' DEPOT ').map((f) => f.label)).toEqual([
      'dépôt',
      'Dépôt du Nord',
      'Grand Dépôt',
    ]);
  });

  it('keeps a few of each group, so that none hides the others', () => {
    const known = [
      ...Array.from({ length: 5000 }, (_, i) => finding(`Prix ${i}`)),
      finding('Prix', 'screens'),
    ];
    const found = find(known, 'prix');
    expect(found).toHaveLength(7);
    expect(found.at(-1)?.group).toBe('screens');
    expect(find(known, '  ')).toEqual([]);
  });
});
