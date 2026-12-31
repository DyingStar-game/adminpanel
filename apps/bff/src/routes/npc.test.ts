import { describe, expect, it } from 'vitest';
import { npcIds as ids } from '@dyingstar-admin/testing';
import { fakeProvider, ORIGIN, setup, signIn, tokens } from '../test/auth';
import { buildApp } from '../test/harness';

const json = (method: string, body?: unknown) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});

describe('npc routes, the NPC gateway (ADR 0031, 0033)', () => {
  it('forbids a word, tries it, allows it again; lists interventions and former names', async () => {
    const { request } = buildApp();
    const at = '/api/npc/speech-blocklist';
    expect((await request(at, json('POST', { phrase: 'Zut' }))).status).toBe(201);
    expect((await request(at, json('POST', { phrase: 'Zut' }))).status).toBe(409);
    expect((await request(at, json('POST', { phrase: ' ' }))).status).toBe(400);
    const blocked = async () =>
      (await request(`${at}/test`, json('POST', { text: 'ah zut' }))).json();
    expect(await blocked()).toEqual({ blocked: true });
    expect((await request(`${at}/2`, json('DELETE'))).status).toBe(204);
    expect(await blocked()).toEqual({ blocked: false });
    expect((await request(`${at}/x`, json('DELETE'))).status).toBe(400);
    expect(await (await request('/api/npc/interventions?limit=10')).json()).toMatchObject({
      items: [{ npcId: ids.camille }, { npcId: ids.elise }],
    });
    expect(await (await request(`/api/npc/npcs/${ids.camille}/names`)).json()).toMatchObject({
      items: [{ oldName: 'Camille Dubois' }],
    });
  });

  it('lists npc among the services with its studio link when configured, and has no routes otherwise', async () => {
    const res = await buildApp({ npcStudioUrl: 'http://npc-studio.test/' }).request('/api/panel');
    expect(await res.json()).toMatchObject({
      services: expect.arrayContaining(['npc']),
      npcStudioUrl: 'http://npc-studio.test',
    });
    // No more cluster client behind the panel (ADR 0033): its routes are gone.
    const app = buildApp();
    expect(
      ((await (await app.request('/api/panel')).json()) as { services: string[] }).services,
    ).not.toContain('npc-client');
    expect(await (await app.request('/api/panel')).json()).toMatchObject({ npcStudioUrl: null });
    expect((await app.request('/api/npc/schedule/patterns')).status).toBe(404);
    expect((await app.request(`/api/npc/npcs/${ids.alain}/tasks`)).status).toBe(404);

    const without = buildApp({ npc: undefined, npcStudioUrl: 'http://npc-studio.test' });
    const panel = await without.request('/api/panel');
    expect(await panel.json()).toMatchObject({ npcStudioUrl: null });
    expect((await without.request('/api/npc/settings')).status).toBe(404);
  });

  it('reads the gateway: who, moderation, tokens', async () => {
    const { request } = buildApp();
    const get = async (path: string) => {
      const res = await request(`/api/npc${path}`);
      expect(res.status, path).toBe(200);
      return (await res.json()) as Record<string, unknown> & { items: unknown[] };
    };

    expect(await get('/settings')).toMatchObject({
      settings: { npcsEnabled: true },
      counts: { total: 5 },
    });
    expect(await get('/npcs')).toMatchObject({
      total: 5,
      items: [
        { id: ids.alain, tokenId: ids.clusterToken },
        { id: ids.berthe },
        { id: ids.camille },
        { id: ids.denis },
        { id: ids.elise, tokenId: ids.playerToken },
      ],
    });
    expect(await get('/npcs?online=true')).toMatchObject({
      total: 5,
      items: [{ id: ids.alain }, { id: ids.camille }],
    });
    expect((await get(`/npcs?token=${ids.playerToken}`)).items).toHaveLength(1);
    expect(await get(`/npcs/${ids.alain}`)).toMatchObject({ npc: { live: { connected: true } } });
    expect(await get(`/npcs/${ids.camille}/moderation`)).toMatchObject({
      mute: { by: 'dev-moderator' },
      audit: [{}],
    });
    expect((await get('/remote-npcs')).items).toHaveLength(2);
    expect((await get('/gateway-tokens')).items).toMatchObject([
      { provisioned: true },
      { label: 'player-kira' },
    ]);
    expect((await get(`/npcs/${ids.alain}/events?kind=connected`)).items).toHaveLength(1);
  });

  it('refuses invalid input before calling an upstream', async () => {
    const { request, npc } = buildApp();
    const status = async (path: string, init: RequestInit = {}) =>
      (await request(`/api/npc${path}`, init)).status;

    expect(await status('/npcs?limit=5000')).toBe(400);
    expect(await status('/npcs/nope')).toBe(400);
    expect(await status(`/npcs/${ids.alain}`, json('PATCH', { role: 'storekeeper' }))).toBe(400);
    expect(await status(`/npcs/${ids.alain}/kick`, json('POST', {}))).toBe(400);
    expect(await status(`/npcs/${ids.alain}/move`, json('POST', { kind: 'fly' }))).toBe(400);
    expect(
      await status('/gateway-tokens', json('POST', { label: 'x', services: { bank: 'read' } })),
    ).toBe(400);
    expect(npc.writes).toHaveLength(0);
  });

  it('writes to the gateway, recording each write', async () => {
    const { request, npc, audited } = buildApp();
    const send = async (path: string, method: string, body?: unknown) => {
      const res = await request(`/api/npc${path}`, json(method, body));
      return {
        status: res.status,
        body: res.status === 204 ? null : ((await res.json()) as Record<string, unknown>),
      };
    };

    expect((await send('/settings', 'PUT', { npcsEnabled: false })).status).toBe(200);
    expect((await send(`/npcs/${ids.denis}`, 'PATCH', { notes: 'test' })).body).toMatchObject({
      npc: { notes: 'test' },
    });
    expect(
      (await send(`/npcs/${ids.camille}/quiet`, 'POST', { durationS: 600, reason: 'spam' })).body,
    ).toMatchObject({ outcome: 'done' });
    // Moving an NPC not in game: the gateway's 409 passed on.
    expect((await send(`/npcs/${ids.berthe}/move`, 'POST', { kind: 'go_home' })).status).toBe(409);
    const created = await send('/gateway-tokens', 'POST', { label: 'p2', maxNpcs: 2 });
    expect(created).toMatchObject({ status: 201, body: { key: expect.stringMatching(/^npcgw_/) } });
    expect((await send(`/npcs/${ids.elise}`, 'DELETE')).status).toBe(204);

    expect(npc.writes.length).toBeGreaterThanOrEqual(5);
    expect(audited.filter((a) => a.service === 'npc').length).toBeGreaterThanOrEqual(5);
  });

  it('opens reads and interventions to moderators, writes to admin and supervisor', async () => {
    const as = async (realmRoles: string[]) => {
      const ctx = setup(fakeProvider(() => tokens({ realmRoles, clientRoles: {} })));
      const { cookie } = await signIn(ctx);
      const send = async (method: string, path: string, body?: unknown) =>
        (
          await ctx.call(`/api/npc${path}`, {
            method,
            cookie,
            headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
            ...(body === undefined ? {} : { body: JSON.stringify(body) }),
          })
        ).status;
      return {
        statuses: {
          roster: await send('GET', '/npcs'),
          moderation: await send('GET', `/npcs/${ids.alain}/moderation`),
          quiet: await send('POST', `/npcs/${ids.alain}/quiet`, { durationS: 60 }),
          switch: await send('PUT', '/settings', { npcsEnabled: false }),
          notes: await send('PATCH', `/npcs/${ids.alain}`, { notes: 'x' }),
          token: await send('POST', '/gateway-tokens', { label: 'x' }),
        },
        patches: ctx.npc.writes.filter((w) => w.call.startsWith('PATCH')).length,
        gatewayTokens: ctx.npc.tokens,
      };
    };

    const moderator = await as(['moderator']);
    expect(moderator.statuses).toEqual({
      roster: 200,
      moderation: 200,
      quiet: 200,
      switch: 403,
      notes: 403,
      token: 403,
    });
    // A refused write never reaches the gateway.
    expect(moderator.patches).toBe(0);
    // The person's own token to the gateway.
    expect(new Set(moderator.gatewayTokens)).toEqual(new Set(['Bearer access']));
    const admin = await as(['admin']);
    expect(admin.statuses).toEqual({
      roster: 200,
      moderation: 200,
      quiet: 200,
      switch: 200,
      notes: 200,
      token: 201,
    });
    expect((await as(['supervisor'])).statuses).toMatchObject({ switch: 200, notes: 200 });
    // Without a moderation role the section stays closed (here, a persistence account).
    const ctx = setup(
      fakeProvider(() => tokens({ clientRoles: { 'dyingstar-admin': ['persistence:write'] } })),
    );
    const { cookie } = await signIn(ctx);
    expect((await ctx.call('/api/npc/npcs', { cookie })).status).toBe(403);
    expect(ctx.npc.tokens).toHaveLength(0);
  });
});
