import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { server } from '@/test/server';
import { ApiError, apiGetKept } from './api';

it('gives the same object back as long as the server says nothing changed', async () => {
  let version = 1;
  server.use(
    http.get('*/api/large', ({ request }) => {
      const etag = `"${version}"`;
      if (version > 2) return HttpResponse.json({ error: 'NO', message: 'No' }, { status: 500 });
      return request.headers.get('if-none-match') === etag
        ? new HttpResponse(null, { status: 304, headers: { etag } })
        : HttpResponse.json({ version }, { headers: { etag } });
    }),
  );
  const read = () => apiGetKept('/api/large', z.object({ version: z.number() }));
  const first = await read();
  expect(await read()).toBe(first);
  version = 2;
  expect(await read()).toEqual({ version: 2 });
  version = 3;
  await expect(read()).rejects.toThrow(ApiError);
});
