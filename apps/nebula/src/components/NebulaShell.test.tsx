import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ALL_PERMISSIONS } from '@dyingstar-admin/schemas';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { PermissionsContext } from '@/hooks/useCan';
import { createQueryClient } from '@/lib/queryClient';
import { useInProcessBff } from '@/test/bff';
import { createNebulaRouter } from '~/router';
import { useView } from '~/stores/view';
import { fakeContext } from '~/test/fixtures';

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    fakeContext().context as never,
  );
  useView.setState(useView.getInitialState(), true);
});
afterEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

const useNebulaAt = (address: string, permissions: readonly string[] = ALL_PERMISSIONS) => {
  useInProcessBff();
  window.history.replaceState(null, '', `/nebula${address}`);
  render(
    <QueryClientProvider client={createQueryClient()}>
      <PermissionsContext.Provider value={permissions}>
        <RouterProvider router={createNebulaRouter()} />
      </PermissionsContext.Provider>
    </QueryClientProvider>,
  );
};

it("shows the panel's screens over the map, and comes back to it", async () => {
  useNebulaAt('/economy');
  const back = await screen.findByRole('button', { name: 'Back to the map' });
  expect(screen.getByRole('main')).toContainElement(
    await screen.findByRole('heading', { level: 1 }),
  );
  await userEvent.click(back);
  await waitFor(() => expect(screen.queryByRole('main')).not.toBeInTheDocument());
  expect(screen.getByRole('application', { name: 'System' })).toBeInTheDocument();
  expect(window.location.pathname).toMatch(/^\/nebula\/?$/);
});

it('opens on the view of a shared address, and keeps it from one screen to another', async () => {
  useNebulaAt('/economy#planet/npcs/npc:n1');
  expect(await screen.findByRole('main')).toBeInTheDocument();
  expect(useView.getState()).toMatchObject({ bodyId: 'planet', subject: 'npcs' });
  await userEvent.click(screen.getByRole('button', { name: 'Back to the map' }));
  await waitFor(() => expect(window.location.pathname).toMatch(/^\/nebula\/?$/));
  await waitFor(() => expect(window.location.hash).toBe('#planet/npcs/npc:n1'));
});

it('says so when the account may not open a screen', async () => {
  useNebulaAt('/laws', ['persistence.read']);
  expect(await screen.findByRole('main')).toHaveTextContent(/laws/i);
  expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
});
