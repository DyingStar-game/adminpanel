import { describe, expect, it } from 'vitest';
import { SECTION_ACCESS, sectionOf } from './sections';

describe('sectionOf', () => {
  it('tells the section of an address, the explorer having every other view', () => {
    expect(sectionOf('/laws/new')).toBe('laws');
    expect(sectionOf('/exploration/names')).toBe('placeNames');
    for (const path of ['/explorer', '/items/x', '/map/x', '/orbit/x', '/']) {
      expect(sectionOf(path)).toBe('explorer');
    }
  });

  it('asks for the right of the service behind the section', () => {
    expect(SECTION_ACCESS[sectionOf('/players/x')].permission).toBe('social.moderate');
    expect(SECTION_ACCESS[sectionOf('/exploration/names')].permission).toBe('persistence.read');
  });
});
