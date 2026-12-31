import { beforeEach, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router';
import { screen } from '@testing-library/react';
import { SessionGate } from '@/pages/SessionGate';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { routeTree } from './routeTree.gen';

/** Opens the panel on its home page with the given permissions. */
const openHome = (permissions: string[]) => {
  server.use(
    http.get('*/api/me', () =>
      HttpResponse.json({
        user: { id: 'user-1', username: 'someone', name: 'Someone' },
        roles: [],
        permissions,
        access: true,
      }),
    ),
  );
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  renderWithProviders(
    <SessionGate>
      <RouterProvider router={router} />
    </SessionGate>,
  );
  return router;
};

beforeEach(() => {
  window.scrollTo = () => undefined;
});

it('sends a narrator to the laws (ADR 0034)', async () => {
  useInProcessBff();
  const router = openHome(['law.write']);
  expect(await screen.findByRole('heading', { name: 'Laws' })).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/laws');
});

it('sends an account that may only moderate to moderation (ADR 0024)', async () => {
  useInProcessBff();
  const router = openHome(['social.moderate']);
  expect(await screen.findByRole('heading', { name: 'Moderation' })).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/moderation');
});
