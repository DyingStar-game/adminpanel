import { createRouter } from '@tanstack/react-router';
import { Route as HomeRoute } from '@/routes/index';
import { routeTree } from '@/routeTree.gen';
import { NebulaShell } from '~/components/NebulaShell';
import { fromHash, useView } from '~/stores/view';

/**
 * The panel's own routes under Nebula's shell (ADR 0035): the same addresses and screens, shown
 * over the map. A screen added to the panel is in Nebula the same day.
 */
routeTree.update({ component: NebulaShell });
// The map is home; the panel's sends people to the explorer.
HomeRoute.update({ component: () => null });

export function createNebulaRouter() {
  // The view a shared address leads to, before anything is drawn.
  useView.setState(fromHash(window.location.hash));
  return createRouter({ routeTree, basepath: '/nebula' });
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createNebulaRouter>;
  }
}
