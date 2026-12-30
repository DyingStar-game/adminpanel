import type { World } from '~/hooks/useWorld';
import type { Body } from '~/lib/bodies';
import { isDesk } from '~/lib/subjects';
import { useView } from '~/stores/view';
import { DeskPanel } from './desk/DeskPanel';
import { JournalPanel } from './JournalPanel';
import { MarketPanel } from './MarketPanel';
import { MissionsPanel } from './MissionsPanel';
import { NpcWatchPanel } from './NpcWatchPanel';
import { OrdersPanel } from './OrdersPanel';

/** What is opened over the subject's list, whatever the subject. */
export function Overlay({ world, bodies }: { world: World; bodies: readonly Body[] }) {
  const desk = useView((s) => s.desk);
  if (isDesk(desk)) return <DeskPanel desk={desk} bodies={bodies} />;
  if (desk === 'journal') return <JournalPanel />;
  if (desk === 'npcWatch') return <NpcWatchPanel world={world} />;
  if (desk === 'orders') return <OrdersPanel world={world} />;
  if (desk === 'missions') return <MissionsPanel />;
  if (desk === 'market') return <MarketPanel />;
  return null;
}
