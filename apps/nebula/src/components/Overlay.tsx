import type { World } from '~/hooks/useWorld';
import type { Body } from '~/lib/bodies';
import { isDesk } from '~/lib/subjects';
import { useView } from '~/stores/view';
import { AuthorizationsPanel } from './AuthorizationsPanel';
import { DeskPanel } from './desk/DeskPanel';
import { JournalPanel } from './JournalPanel';
import { LawsPanel } from './LawsPanel';
import { MarketPanel } from './MarketPanel';
import { MissionsPanel } from './MissionsPanel';
import { NpcWatchPanel } from './NpcWatchPanel';
import { OffencesPanel } from './OffencesPanel';
import { OrdersPanel } from './OrdersPanel';
import { ZonesPanel } from './ZonesPanel';

/** What is opened over the subject's list, whatever the subject. */
export function Overlay({ world, bodies }: { world: World; bodies: readonly Body[] }) {
  const bodyId = useView((s) => s.bodyId);
  const desk = useView((s) => s.desk);
  const body = bodies.find((b) => b.id === bodyId);
  if (isDesk(desk)) return <DeskPanel desk={desk} bodies={bodies} />;
  if (desk === 'journal') return <JournalPanel />;
  if (desk === 'npcWatch') return <NpcWatchPanel world={world} />;
  if (desk === 'orders') return <OrdersPanel world={world} />;
  if (desk === 'missions') return <MissionsPanel />;
  if (desk === 'market') return <MarketPanel />;
  if (desk === 'laws') return <LawsPanel />;
  if (desk === 'offences') return <OffencesPanel />;
  if (desk === 'authorizations') return <AuthorizationsPanel />;
  if (desk === 'zones') return <ZonesPanel world={world} body={body} />;
  return null;
}
