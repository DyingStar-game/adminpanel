import { describe, expect, it } from 'vitest';
import { zNpc } from '@dyingstar-admin/contracts/npc';
import { createNpcDataset, npcIds as ids } from '@dyingstar-admin/testing';
import {
  actionName,
  identityFormValues,
  identityPatch,
  isClusterNpc,
  isManualAction,
  liveState,
  studioLink,
} from './npcs';

const data = createNpcDataset();
const npc = (id: string) => zNpc.parse(data.npcs.find((n) => n.id === id));

describe('NPC helpers (ADR 0031, 0033)', () => {
  it('tells the live state', () => {
    expect(liveState({ running: true, connected: true })).toBe('connected');
    expect(liveState({ running: true, connected: false })).toBe('running');
    expect(liveState({ running: false, connected: false })).toBe('stopped');
  });

  it('reads a manual task in the current action', () => {
    expect(isManualAction('manual:take_a_walk')).toBe(true);
    expect(actionName('manual:take_a_walk')).toBe('take_a_walk');
    expect(isManualAction('depot_store_item')).toBe(false);
  });

  it("links to the cluster client's studio, and only with one", () => {
    expect(studioLink('http://npc-studio.test/')).toBe('http://npc-studio.test/#/npcs');
    expect(studioLink('http://npc-studio.test', ids.alain)).toBe(
      `http://npc-studio.test/#/npcs/${ids.alain}`,
    );
    expect(studioLink(null, ids.alain)).toBeNull();
    expect(studioLink(undefined)).toBeNull();
  });

  it("tells the cluster client's NPCs by their token", () => {
    expect(isClusterNpc(npc(ids.alain), data.tokens)).toBe(true);
    expect(isClusterNpc(npc(ids.elise), data.tokens)).toBe(false);
    expect(isClusterNpc(npc(ids.alain), undefined)).toBe(false);
  });

  it("sends what changed of who it is (the gateway's)", () => {
    const denis = npc(ids.denis);
    const form = identityFormValues(denis);
    expect(identityPatch(denis, form)).toEqual({});
    expect(
      identityPatch(denis, { ...form, firstName: ' Dany ', planet: 'tarsis_3', notes: '' }),
    ).toEqual({
      firstName: 'Dany',
      planet: 'tarsis_3',
    });
  });
});
