import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import type { Permission } from '@dyingstar-admin/schemas';
import { TooltipProvider } from '@/components/ui/tooltip';
import { PermissionsContext } from '@/hooks/useCan';
import type { World } from '~/hooks/useWorld';
import { Hierarchy } from '~/lib/powers';
import { useView } from '~/stores/view';
import { mark, network } from './fixtures';

const START = useView.getInitialState();

/** Renders over a bare router (links need one), with a fresh view and the given rights. */
export function renderNebula(
  ui: ReactElement,
  {
    permissions = [],
    view = {},
  }: { permissions?: Permission[]; view?: Partial<typeof START> } = {},
) {
  useView.setState({ ...START, ...view }, true);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree: createRootRoute({ component: () => ui, notFoundComponent: () => ui }),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  const rendered = render(
    <QueryClientProvider client={queryClient}>
      <PermissionsContext.Provider value={permissions}>
        <TooltipProvider>
          <RouterProvider router={router as never} />
        </TooltipProvider>
      </PermissionsContext.Provider>
    </QueryClientProvider>,
  );
  return { ...rendered, router, queryClient };
}

export const world = (over: Partial<World> = {}): World => ({
  marks: [mark()],
  network: network(),
  now: network(),
  then: null,
  ways: null,
  states: new Map(),
  hierarchy: new Hierarchy([]),
  online: undefined,
  communes: new Map(),
  loading: false,
  failed: false,
  counts: [],
  groundRadius: 6e6,
  ...over,
});
