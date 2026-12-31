import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { setupServer } from 'msw/node';
import {
  zCatalogue,
  zGetApiAdminLawsByIdResponse,
  zGetApiAdminLawsResponse,
  zGetApiAdminOffencesResponse,
  zGetApiAdminAuthorizationsResponse,
} from '@dyingstar-admin/contracts/law';
import { createLawMock, LAW_URL, lawIds } from './lawMock';

const mock = createLawMock();
const server = setupServer(...mock.handlers);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());

const read = async (path: string): Promise<unknown> =>
  (await fetch(`${LAW_URL}/api/admin${path}`)).json();

describe('law mock (ADR 0013)', () => {
  it('serves what the contract describes', async () => {
    expect(zCatalogue.safeParse(await read('/catalogue')).error).toBeUndefined();
    const laws = zGetApiAdminLawsResponse.parse(await read('/laws'));
    expect(laws.items.map((l) => l.id)).toEqual([lawIds.parking, lawIds.damage]);
    expect(
      zGetApiAdminLawsByIdResponse.safeParse(await read(`/laws/${lawIds.parking}`)).error,
    ).toBeUndefined();
    expect(zGetApiAdminOffencesResponse.parse(await read('/offences')).total).toBe(2);
    expect(zGetApiAdminAuthorizationsResponse.parse(await read('/authorizations')).total).toBe(1);
  });

  it('refuses a law in force to a narrator', async () => {
    mock.state.lead = false;
    const res = await fetch(`${LAW_URL}/api/admin/laws/${lawIds.parking}/repeal`, {
      method: 'POST',
    });
    expect(res.status).toBe(403);
  });
});
