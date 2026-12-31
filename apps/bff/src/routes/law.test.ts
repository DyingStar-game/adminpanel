import { describe, expect, it } from 'vitest';
import { lawIds, simulationIds } from '@dyingstar-admin/testing';
import { fakeProvider, ORIGIN, setup, signIn, tokens } from '../test/auth';
import { buildApp } from '../test/harness';

const json = (method: string, body?: unknown) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});
const draft = {
  authorityId: simulationIds.ares,
  act: 'damage',
  steps: [[{ type: 'warning' }]],
  enforced: false,
  title: { en: 'A', fr: 'A' },
  description: { en: 'B', fr: 'B' },
};

describe('law routes (ADR 0034)', () => {
  it('lists law among the services when configured', async () => {
    const services = async (app: ReturnType<typeof buildApp>) =>
      ((await (await app.request('/api/panel')).json()) as { services: string[] }).services;
    expect(await services(buildApp())).toContain('law');
    const without = buildApp({ law: undefined });
    expect(await services(without)).not.toContain('law');
    expect((await without.request('/api/law/laws')).status).toBe(404);
  });

  it('reads the catalogue, the places, the laws, the offences and the authorizations', async () => {
    const { request } = buildApp();
    const get = async (path: string) => {
      const res = await request(`/api/law${path}`);
      expect(res.status, path).toBe(200);
      return (await res.json()) as { items: unknown[] };
    };
    expect(await get('/catalogue')).toMatchObject({ acts: { parking: { lasts: true } } });
    expect((await get('/jurisdictions')).items).toHaveLength(2);
    expect((await get('/powers')).items).toHaveLength(3);
    expect((await get('/zones')).items).toHaveLength(2);
    expect((await get('/laws/findings')).items).toHaveLength(1);
    expect((await get(`/laws?authorityId=${simulationIds.ares}`)).items).toHaveLength(2);
    expect((await get(`/laws?lineId=${lawIds.parkingLine}&limit=100`)).items).toHaveLength(2);
    expect(await get(`/laws/${lawIds.parking}`)).toMatchObject({ law: { version: 2 } });
    expect((await get('/offences?status=observed')).items).toHaveLength(1);
    expect((await get('/authorizations?code=depot-parking')).items).toHaveLength(1);
  });

  it('refuses invalid input before calling law', async () => {
    const { request, law } = buildApp();
    const status = async (path: string, init: RequestInit = {}) =>
      (await request(`/api/law${path}`, init)).status;
    expect(await status('/laws/not-an-id')).toBe(400);
    expect(await status('/laws?limit=500')).toBe(400);
    expect(await status('/offences?status=lost')).toBe(400);
    expect(await status('/laws', json('POST', { ...draft, steps: [] }))).toBe(400);
    expect(await status('/authorizations', json('POST', { code: 'x' }))).toBe(400);
    expect(law.tokens).toHaveLength(0);
  });

  it('writes, amends, repeals, previews, pardons and handles authorizations', async () => {
    const { request, law, audited } = buildApp();
    const send = async (path: string, init: RequestInit, status = 200) => {
      const res = await request(`/api/law${path}`, init);
      expect(res.status, path).toBe(status);
      return (await res.json()) as { id: string };
    };
    const created = await send('/laws', json('POST', draft), 201);
    const amended = await send(`/laws/${created.id}`, json('PATCH', { memoryDays: 7 }));
    expect(amended).toMatchObject({ version: 2, memoryDays: 7 });
    await send(`/laws/${amended.id}/repeal`, json('POST'));
    expect(
      await send(
        '/laws/preview',
        json('POST', {
          act: 'damage',
          steps: [[{ type: 'fine', amount: 10, per: { attribute: 'cost', rate: 2, above: 5 } }]],
          measures: { cost: 25 },
        }),
      ),
    ).toMatchObject({ applies: true, fine: 50 });
    await send(`/offences/${lawIds.offence}/pardon`, json('POST'));
    await send(
      '/authorizations',
      json('POST', {
        authorityId: simulationIds.ares,
        code: 'x',
        holderType: 'player',
        holderId: simulationIds.m0002,
      }),
      201,
    );
    await send(`/authorizations/${lawIds.authorization}/revoke`, json('POST'));
    expect(law.writes).toHaveLength(6);
    expect(audited.map((entry) => entry.service)).toContain('law');
  });

  it("says why law refuses rules that do not hold together, or a narrator's reach", async () => {
    const { request, law } = buildApp();
    const incoherent = await request('/api/law/laws', json('POST', { ...draft, act: 'driving' }));
    expect(incoherent.status).toBe(400);
    expect(await incoherent.json()).toMatchObject({
      message: 'conditions: driving alone is no offence, say when it is',
    });
    law.state.lead = false;
    const refused = await request('/api/law/laws', json('POST', { ...draft, enforced: true }));
    expect(refused.status).toBe(403);
  });

  it('opens to narrators, keeps pardons and authorizations to the leads, sends their token', async () => {
    const as = async (roles: string[]) => {
      const ctx = setup(fakeProvider(() => tokens({ realmRoles: roles, clientRoles: {} })));
      const { cookie } = await signIn(ctx);
      return { ctx, cookie };
    };
    const narrator = await as(['narrator']);
    expect((await narrator.ctx.call('/api/law/laws', { cookie: narrator.cookie })).status).toBe(
      200,
    );
    expect(narrator.ctx.law.tokens[0]).toMatch(/^Bearer /);
    const pardon = `/api/law/offences/${lawIds.offence}/pardon`;
    const post = { method: 'POST', headers: { Origin: ORIGIN } };
    expect((await narrator.ctx.call(pardon, { ...post, cookie: narrator.cookie })).status).toBe(
      403,
    );
    expect(narrator.ctx.law.writes).toHaveLength(0);

    const moderator = await as(['moderator']);
    expect((await moderator.ctx.call('/api/law/laws', { cookie: moderator.cookie })).status).toBe(
      403,
    );
  });
});
