import { expect, it } from 'vitest';
import { socialIds } from '@dyingstar-admin/testing';
import { fakeProvider, setup, signIn, tokens } from '../test/auth';
import { buildApp } from '../test/harness';

it('reads what a holder owns as svc-admin, and nothing of an unknown kind', async () => {
  const { request, inventory } = buildApp();
  const goods = {
    stacks: [{ goodType: 'ore.gold', quantity: 4, held: 0, carried: 0, available: 4 }],
    instances: [],
    instancesTotal: 0,
  };
  inventory.goods[socialIds.griefer] = goods;
  const res = await request(`/api/inventory/holders/player/${socialIds.griefer}`);
  expect(await res.json()).toEqual(goods);
  expect(inventory.tokens).toEqual(['Bearer svc-admin-token']);
  expect((await request(`/api/inventory/holders/pet/${socialIds.griefer}`)).status).toBe(400);
});

it('is for who holds inventory:read', async () => {
  const ctx = setup(fakeProvider(() => tokens({ realmRoles: ['moderator'] })));
  const { cookie } = await signIn(ctx);
  const res = await ctx.call(`/api/inventory/holders/player/${socialIds.griefer}`, { cookie });
  expect(res.status).toBe(403);
});
