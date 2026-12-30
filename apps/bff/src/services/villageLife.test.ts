import { expect, it } from 'vitest';
import { simulationIds as ids } from '@dyingstar-admin/testing';
import { buildApp } from '../test/harness';

it('puts the life of a village together, and names who holds a post', async () => {
  const { request, universesimulator } = buildApp();
  const path = `/api/simulation/villages/${ids.c0001}`;
  const life = async () => (await request(`${path}/life`)).json();
  expect(await life()).toMatchObject({
    years: 3,
    adultYears: 15,
    posts: [
      { post: 'mayor', holder: ids.elder },
      { post: 'merchant', holder: null },
    ],
    days: [{ births: 4 }, { births: 2 }],
    economy: { fund: 12_500 },
  });
  const name = (post: string, body: object) =>
    request(`${path}/posts/${post}`, { method: 'PUT', body: JSON.stringify(body) });
  expect((await name('mayor', { notableId: ids.adult })).status).toBe(200);
  expect((await name('mayor', { notableId: ids.child })).status).toBe(400);
  expect((await name('mayor', {})).status).toBe(400);
  expect((await name('merchant', { notableId: null })).status).toBe(200);
  expect(await life()).toMatchObject({ posts: [{ holder: ids.adult }, { holder: null }] });
  // What the contract refuses never leaves the panel.
  expect(universesimulator.writes).toHaveLength(3);
});

it('has no economy where it is switched off', async () => {
  const { request } = buildApp();
  const res = await request(`/api/simulation/villages/${ids.m0002}/life`);
  expect(await res.json()).toMatchObject({ posts: [], notables: [], days: [], economy: null });
});
