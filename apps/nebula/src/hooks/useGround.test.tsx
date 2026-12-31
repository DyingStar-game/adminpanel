import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { server } from '@/test/server';
import { body } from '~/test/fixtures';
import { useGround } from './useGround';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

it('gives relief to a body the game publishes, none to the others', async () => {
  server.use(
    http.get('*/api/terrain', () =>
      HttpResponse.json({
        bodies: { tarsis_3: { version: 'v', nsideMin: 1, nsideMax: 64, paint: null } },
      }),
    ),
  );
  const { result, rerender } = renderHook(({ model }) => useGround(body({ model })), {
    wrapper,
    initialProps: { model: 'tarsis_3' },
  });
  await waitFor(() => expect(result.current).not.toBeNull());
  rerender({ model: 'constructor' });
  expect(result.current).toBeNull();
});
