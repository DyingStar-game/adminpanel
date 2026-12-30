import type { World } from '~/hooks/useWorld';
import type { Body } from '~/lib/bodies';
import { isDesk } from '~/lib/subjects';
import { useView } from '~/stores/view';
import { AuthorizationsPanel } from './AuthorizationsPanel';
import { AnnouncePanel } from './AnnouncePanel';
import { BuildPanel } from './BuildPanel';
import { DoingsPanel } from './DoingsPanel';
import { CorporationsPanel } from './CorporationsPanel';
import { DeskPanel } from './desk/DeskPanel';
import { JournalPanel } from './JournalPanel';
import { LawsPanel } from './LawsPanel';
import { MarketPanel } from './MarketPanel';
import { MissionsPanel } from './MissionsPanel';
import { NotesPanel } from './NotesPanel';
import { NpcWatchPanel } from './NpcWatchPanel';
import { MoneyPanel } from './MoneyPanel';
import { OffencesPanel } from './OffencesPanel';
import { OrdersPanel } from './OrdersPanel';
import { TreasuryPanel } from './TreasuryPanel';
import { UnpaidPanel } from './UnpaidPanel';
import { ZonesPanel } from './ZonesPanel';

/** What is opened over the subject's list, whatever the subject. */
export function Overlay({ world, bodies }: { world: World; bodies: readonly Body[] }) {
  const bodyId = useView((s) => s.bodyId);
  const desk = useView((s) => s.desk);
  const body = bodies.find((b) => b.id === bodyId);
  if (isDesk(desk)) return <DeskPanel desk={desk} bodies={bodies} />;
  if (desk === 'journal') return <JournalPanel />;
  if (desk === 'notes') return <NotesPanel body={body} />;
  if (desk === 'npcWatch') return <NpcWatchPanel world={world} />;
  if (desk === 'orders') return <OrdersPanel world={world} />;
  if (desk === 'missions') return <MissionsPanel />;
  if (desk === 'market') return <MarketPanel />;
  if (desk === 'money') return <MoneyPanel />;
  if (desk === 'corporations') return <CorporationsPanel />;
  if (desk === 'treasury') return <TreasuryPanel />;
  if (desk === 'announce') return <AnnouncePanel body={body} />;
  if (desk === 'unpaid') return <UnpaidPanel world={world} />;
  if (desk === 'doings') return <DoingsPanel world={world} />;
  if (desk === 'build') return <BuildPanel />;
  if (desk === 'laws') return <LawsPanel />;
  if (desk === 'offences') return <OffencesPanel />;
  if (desk === 'authorizations') return <AuthorizationsPanel />;
  if (desk === 'zones') return <ZonesPanel world={world} body={body} />;
  return null;
}
