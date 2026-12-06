import { describe, expect, it } from 'vitest';
import { NpcSearchSchema, NpcsSearchSchema } from './npcSearch';

describe('NPCs URL state (ADR 0031, 0033)', () => {
  it('opens on the roster, first page', () => {
    expect(NpcsSearchSchema.parse({})).toEqual({ tab: 'roster', page: 1 });
  });

  it('keeps valid filters and drops invalid ones', () => {
    expect(
      NpcsSearchSchema.parse({
        tab: 'tokens',
        token: '70ce0000-0000-4000-8000-000000000001',
        online: 'yes',
        page: '3',
      }),
    ).toEqual({
      tab: 'tokens',
      token: '70ce0000-0000-4000-8000-000000000001',
      page: 3,
    });
    expect(NpcsSearchSchema.parse({ tab: 'routines', token: 'pilot', page: 0 })).toEqual({
      tab: 'roster',
      page: 1,
    });
  });

  it("opens an NPC's page on its overview", () => {
    expect(NpcSearchSchema.parse({})).toEqual({ tab: 'overview' });
    expect(NpcSearchSchema.parse({ tab: 'moderation' })).toEqual({ tab: 'moderation' });
    // The client's tabs are gone (its studio has them): back to the overview.
    expect(NpcSearchSchema.parse({ tab: 'logs' })).toEqual({ tab: 'overview' });
  });
});
