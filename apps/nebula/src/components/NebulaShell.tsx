import { useEffect, useMemo, useState } from 'react';
import { Outlet, useNavigate, useRouterState, type NavigateOptions } from '@tanstack/react-router';
import type { Item } from '@dyingstar-admin/schemas';
import { useTranslation } from 'react-i18next';
import { ServiceNotice } from '@/components/molecules/ServiceNotice';
import { ItemActionsHost } from '@/components/organisms/ItemActionsHost';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useCan } from '@/hooks/useCan';
import { useItemNavigation } from '@/hooks/useItemNavigation';
import { useSimulationState } from '@/hooks/useSimulation';
import { SECTION_ACCESS, sectionOf } from '@/lib/sections';
import { useAttention } from '~/hooks/useAttention';
import { useAccess } from '~/hooks/useAccess';
import { useEvents } from '~/hooks/useEvents';
import { useLayer } from '~/hooks/useLayer';
import { useTeamwork } from '~/hooks/useTeam';
import { useBodies, useSimulatedBody, useWorld, type World } from '~/hooks/useWorld';
import { cn } from '@/lib/cn';
import { useNebulaText } from '~/i18n';
import { openingSubject } from '~/lib/subjects';
import { sunDirection } from '~/lib/bodies';
import type { Mark } from '~/lib/marks';
import { toHash, useView } from '~/stores/view';
import { CaseSheet } from './desk/CaseSheet';
import { PlaceNameSheet } from './desk/PlaceNameSheet';
import { EnginePill } from './EnginePill';
import { EventsPanel } from './EventsPanel';
import { FollowBanner } from './FollowBanner';
import { LifeLegend } from './LifeLegend';
import { Overlay } from './Overlay';
import { PlaceObject } from './PlaceObject';
import { ScreenDrawer } from './ScreenDrawer';
import { SendNpc } from './SendNpc';
import { SubjectDock } from './SubjectDock';
import { SubjectPanel } from './SubjectPanel';
import { PersonSheet } from './sheets/PersonSheet';
import { ThingSheet } from './sheets/ThingSheet';
import { TopBar } from './TopBar';
import { UniverseCanvas } from './UniverseCanvas';

/** The villages things can happen in: those simulated, when one may know which. */
const livingVillages = ({ marks, now }: World) => {
  const simulated = now && new Set(now.villages.map((v) => v.id));
  return marks.filter((m) => m.kind === 'village' && m.name && (!simulated || simulated.has(m.id)));
};

/**
 * Nebula's one page (ADR 0035): the map is the screen, everything else is over it and comes on
 * demand — what to look at below, its list on the left, the thing picked on the right, a screen
 * of the panel in the drawer.
 */
export function NebulaShell() {
  const { n } = useNebulaText();
  const navigate = useNavigate();
  const access = useAccess();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { bodyId, subject, selection, sending, desk, placing, goTo, select, place } = useView();
  const { t } = useTranslation();
  const can = useCan();
  const { bodies, ready, failed } = useBodies();
  const body = bodies.find((b) => b.id === bodyId);
  const world = useWorld(bodyId);
  const eventful = useEvents(body, bodies, world.marks);
  const announcing = useLayer(['events']) !== null && !world.then;
  const { attention, total } = useAttention(world.now);
  const simulation = useSimulationState(
    access({ service: 'universesimulator', permission: 'simulation.view' }),
  );
  // Goods on the road are the present's: nothing moves in the past.
  const running = !simulation.data?.state.paused && !world.then;
  const [destination, setDestination] = useState<Mark | null>(null);

  // The address of the view, to share or to come back to. Written by the router: writing it
  // beside would undo a change of screen that is under way.
  const hash = toHash({ bodyId, subject, selection });
  useEffect(
    () =>
      void navigate({
        to: '.',
        search: true,
        hash,
        replace: true,
        hashScrollIntoView: false,
      } as NavigateOptions),
    [navigate, hash, pathname],
  );

  // The world the simulation runs is where things wait: its federation says which one.
  const home = useSimulatedBody();
  const alerts = useMemo(() => new Map(home && total ? [[home, total]] : []), [home, total]);
  const sun = useMemo(
    () => (body ? sunDirection(body, new Map(bodies.map((b) => [b.id, b]))) : null),
    [body, bodies],
  );

  // An address says what to look at; without one, it is what this account acts on.
  useEffect(() => {
    if (!useView.getState().bodyId) useView.setState({ subject: openingSubject(can) });
    // Once: afterwards the person chooses.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toMap = () => void navigate({ to: '/' });
  const onScreen = pathname !== '/';
  const { permission, deniedKey } = SECTION_ACCESS[sectionOf(pathname)];
  // On a screen, as in the panel; on the map, the new thing is picked and a deleted one let go.
  const { afterCreate, afterDelete } = useItemNavigation();
  useTeamwork();
  const created = (item: Item) => {
    place(null);
    if (onScreen) afterCreate(item);
    else goTo({ kind: 'object', id: item.object_uuid });
  };
  const deleted = (item: Item) => (onScreen ? afterDelete(item) : select(null));

  return (
    <TooltipProvider>
      <div className="relative h-dvh overflow-hidden bg-background text-foreground">
        <UniverseCanvas
          bodies={bodies}
          body={body}
          world={world}
          alerts={alerts}
          eventful={eventful}
          running={running}
          onDestination={setDestination}
        />
        <TopBar
          body={body}
          bodies={bodies}
          world={world}
          attention={attention}
          total={total}
          home={home}
        />
        {!body && (
          <p
            role="status"
            className={cn(
              'pointer-events-none absolute inset-x-0 text-center text-sm text-fg-2',
              failed ? 'top-1/2' : 'bottom-8',
            )}
          >
            {n(failed ? 'system.unavailable' : ready ? 'system.hint' : 'system.loading')}
          </p>
        )}
        {/* Without a map, people are still found by name and what waits is still handled. */}
        {!body && failed && <SubjectDock bodyId={undefined} network={world.now} />}
        {body && (
          <>
            {placing && <PlaceObject world={world} body={body} />}
            {!desk &&
              !placing &&
              (announcing ? (
                <EventsPanel eventful={eventful} villages={livingVillages(world)} />
              ) : (
                <SubjectPanel world={world} />
              ))}
            <SubjectDock bodyId={body.id} network={world.now} />
            {!world.then && <LifeLegend running={running} roads={!!world.ways} />}
            {selection && !placing && (
              <ThingSheet body={body} world={world} sun={sun} eventful={eventful} />
            )}
            {sending && (
              <SendNpc
                npc={sending}
                destination={destination}
                onDone={() => setDestination(null)}
              />
            )}
          </>
        )}
        {!body && selection && <PersonSheet selection={selection} world={world} />}
        {!placing && <Overlay world={world} bodies={bodies} />}
        {selection?.kind === 'report' && <CaseSheet id={selection.id} world={world} />}
        {selection?.kind === 'placeName' && <PlaceNameSheet id={selection.id} bodies={bodies} />}
        <FollowBanner />
        <EnginePill />
        {onScreen && (
          <ScreenDrawer onClose={toMap}>
            {can(permission) ? <Outlet /> : <ServiceNotice message={t(deniedKey)} />}
          </ScreenDrawer>
        )}
      </div>
      <ItemActionsHost onCreated={created} onDeleted={deleted} />
      <Toaster theme="dark" />
    </TooltipProvider>
  );
}
