import {
  BadgeCentIcon,
  ActivityIcon,
  BlocksIcon,
  BanIcon,
  CalendarClockIcon,
  Building2Icon,
  ClipboardListIcon,
  CoinsIcon,
  EarIcon,
  ContactIcon,
  FilePlusIcon,
  FileUpIcon,
  FlagIcon,
  FootprintsIcon,
  GaugeIcon,
  GavelIcon,
  HammerIcon,
  KeyRoundIcon,
  ListTreeIcon,
  MapIcon,
  MapPinnedIcon,
  MegaphoneIcon,
  MessageSquareWarningIcon,
  OrbitIcon,
  PackagePlusIcon,
  PackageXIcon,
  PickaxeIcon,
  PiggyBankIcon,
  ReceiptTextIcon,
  ScaleIcon,
  ShieldIcon,
  SquareDashedIcon,
  StampIcon,
  StoreIcon,
  TagIcon,
  ThermometerIcon,
  TruckIcon,
  UserSearchIcon,
  WarehouseIcon,
  WaypointsIcon,
  WindIcon,
  BotIcon,
  BoxesIcon,
  ChartCandlestickIcon,
  LandmarkIcon,
  PawPrintIcon,
  UsersIcon,
  type LucideIcon,
} from 'lucide-react';
import type { LinkProps } from '@tanstack/react-router';
import type { Permission } from '@dyingstar-admin/schemas';
import type { HeatId } from './heat';
import type { SkyId } from './weather';
import type { MarkKind } from './marks';
import type { NebulaKey } from '~/i18n';

export const SUBJECT_IDS = [
  'territory',
  'economy',
  'npcs',
  'players',
  'nature',
  'objects',
] as const;
export type SubjectId = (typeof SUBJECT_IDS)[number];

/** What a tool or a subject asks for: a service this panel has, a right this account holds. */
export interface Access {
  service: string;
  permission: Permission;
}

/** A screen of the panel, opened over the map. */
export interface Tool extends Access {
  label: NebulaKey;
  icon: LucideIcon;
  /** None: it only exists over the map. */
  to?: NonNullable<LinkProps['to']>;
  /** Search of the route; `body` stands for the body on screen. */
  search?: (body: string | undefined) => Record<string, unknown>;
  /** Handled over the map; the screen then only has what is over. */
  desk?: OverlayId;
  /** Now and then only, for later, or already on the map: behind « More », out of the way. */
  aside?: true;
  /** The route is the body's own (`/map/$uuid`). */
  ofBody?: boolean;
}

/** What waits for someone and is handled over the map. */
const DESK_IDS = ['reports', 'placeNames', 'sanctions'] as const;
export type DeskId = (typeof DESK_IDS)[number];
/** What takes the place of the subject's list, whatever the subject. */
export type OverlayId =
  | DeskId
  | 'journal'
  | 'notes'
  | 'npcWatch'
  | 'orders'
  | 'missions'
  | 'market'
  | 'laws'
  | 'offences'
  | 'zones'
  | 'authorizations'
  | 'money'
  | 'corporations'
  | 'treasury'
  | 'build'
  | 'doings'
  | 'announce'
  | 'dustWall'
  | 'unpaid';
export const isDesk = (id: OverlayId | null): id is DeskId => DESK_IDS.some((d) => d === id);

export type LayerId = HeatId | SkyId | 'events';

/** What a subject may lay over its map, one at a time. */
export interface Layer extends Access {
  id: LayerId;
  label: NebulaKey;
  icon: LucideIcon;
  /** Nothing of it is written down: it has no past. */
  live?: true;
}

export interface Subject extends Access {
  id: SubjectId;
  icon: LucideIcon;
  /** What it puts forward on the map; villages stay behind everything, as landmarks. */
  marks: readonly MarkKind[];
  /** Also drawn and picked on its map, without being what its list is about. */
  also?: readonly MarkKind[];
  routes: 'plain' | 'strong' | null;
  tools: readonly Tool[];
  layers?: readonly Layer[];
  /** One may go back in time over it. */
  past?: true;
  /** The layer it opens with; none unless said. */
  layer?: LayerId;
  /** Whose work it is: Nebula opens on the first subject one acts in. */
  acts?: Permission;
}

const persistence: Access = { service: 'persistence', permission: 'persistence.read' };
const simulation: Access = { service: 'universesimulator', permission: 'simulation.view' };
const npc: Access = { service: 'npc', permission: 'npc.view' };
const social: Access = { service: 'social', permission: 'social.moderate' };
const economy: Access = { service: 'economie', permission: 'economie.dashboard' };
const law: Access = { service: 'law', permission: 'law.write' };
const weather: Access = { service: 'weather', permission: 'persistence.read' };
const market: Access = { service: 'market', permission: 'market.read' };
const mission: Access = { service: 'mission', permission: 'mission.read' };

/** Villages live through them whatever the question asked. */
const EVENTS: Layer = {
  service: 'universesimulator',
  permission: 'events.view',
  id: 'events',
  label: 'events.title',
  icon: CalendarClockIcon,
  live: true,
};

/**
 * The subjects of the map (ADR 0035), each a question one asks rather than a service, and every
 * screen of the admin panel under the one it belongs to: `parity.test.ts` refuses a panel route no subject leads to. A new subject or
 * screen is an entry here; nothing else knows the list.
 */
export const SUBJECTS: readonly Subject[] = [
  {
    id: 'territory',
    icon: LandmarkIcon,
    ...simulation,
    acts: 'events.plan',
    marks: ['village'],
    routes: 'plain',
    layers: [EVENTS],
    tools: [
      {
        ...social,
        label: 'tools.politics',
        aside: true,
        icon: MapIcon,
        to: '/organisations',
        search: () => ({ tab: 'politics', q: '', page: 1 }),
      },
      {
        ...law,
        label: 'tools.laws',
        desk: 'laws',
        icon: ScaleIcon,
        to: '/laws',
        search: () => ({ tab: 'laws', page: 1 }),
      },
      { ...law, label: 'tools.newLaw', aside: true, icon: FilePlusIcon, to: '/laws/new' },
      {
        ...law,
        label: 'tools.offences',
        desk: 'offences',
        icon: GavelIcon,
        to: '/laws',
        search: () => ({ tab: 'offences', page: 1 }),
      },
      {
        ...law,
        label: 'tools.zones',
        aside: true,
        desk: 'zones',
        icon: SquareDashedIcon,
        to: '/laws',
        search: () => ({ tab: 'zones', page: 1 }),
      },
      {
        ...law,
        label: 'tools.authorizations',
        aside: true,
        desk: 'authorizations',
        icon: StampIcon,
        to: '/laws',
        search: () => ({ tab: 'authorizations', page: 1 }),
      },
      { ...law, label: 'tools.importLaws', aside: true, icon: FileUpIcon, to: '/laws/import' },
    ],
  },
  {
    id: 'economy',
    icon: ChartCandlestickIcon,
    ...simulation,
    marks: ['village', 'depot', 'mine', 'vehicle', 'rock'],
    routes: 'strong',
    past: true,
    layers: [
      { ...simulation, id: 'shortage', label: 'heat.shortage', icon: PackageXIcon },
      { ...simulation, id: 'price', label: 'heat.price', icon: BadgeCentIcon, live: true },
      { ...simulation, id: 'transport', label: 'heat.transport', icon: TruckIcon, live: true },
      EVENTS,
    ],
    tools: [
      {
        ...simulation,
        label: 'tools.stocks',
        aside: true,
        icon: WarehouseIcon,
        to: '/simulation',
        search: tab('stocks'),
      },
      {
        ...simulation,
        label: 'tools.orders',
        desk: 'orders',
        icon: ClipboardListIcon,
        to: '/simulation',
        search: tab('orders'),
      },
      {
        ...mission,
        label: 'tools.missions',
        desk: 'missions',
        icon: FlagIcon,
        to: '/missions',
        search: () => ({ page: 1 }),
      },
      { ...market, label: 'tools.market', aside: true, desk: 'market', icon: StoreIcon },
      {
        ...simulation,
        label: 'tools.prices',
        aside: true,
        icon: TagIcon,
        to: '/simulation',
        search: tab('prices'),
      },
      {
        ...economy,
        label: 'tools.economy',
        desk: 'money',
        icon: CoinsIcon,
        to: '/economy',
        search: () => ({ days: 30 }),
      },
      {
        ...social,
        label: 'tools.corporations',
        desk: 'corporations',
        icon: Building2Icon,
        to: '/organisations',
        search: () => ({ tab: 'corporations', q: '', page: 1 }),
      },
      {
        service: 'economie-wallets',
        permission: 'economie.politicsRead',
        label: 'tools.unpaid',
        aside: true,
        desk: 'unpaid',
        icon: ReceiptTextIcon,
      },
      {
        ...simulation,
        label: 'tools.treasury',
        aside: true,
        desk: 'treasury',
        icon: PiggyBankIcon,
        to: '/simulation',
        search: tab('treasury'),
      },
      {
        ...simulation,
        label: 'tools.network',
        aside: true,
        icon: WaypointsIcon,
        to: '/simulation',
        search: tab('network'),
      },
      {
        ...simulation,
        label: 'tools.world',
        aside: true,
        icon: PickaxeIcon,
        to: '/simulation',
        search: tab('world'),
      },
      {
        ...simulation,
        label: 'tools.engine',
        aside: true,
        icon: GaugeIcon,
        to: '/simulation',
        search: tab('overview'),
      },
    ],
  },
  {
    id: 'npcs',
    icon: BotIcon,
    ...npc,
    permission: 'npc.see',
    marks: ['npc'],
    routes: 'plain',
    layers: [EVENTS],
    tools: [
      {
        ...npc,
        label: 'tools.roster',
        icon: ContactIcon,
        to: '/npcs',
        search: () => ({ tab: 'roster', page: 1 }),
      },
      {
        ...npc,
        label: 'tools.npcActivity',
        aside: true,
        icon: ActivityIcon,
        to: '/npcs',
        search: () => ({ tab: 'activity', page: 1 }),
      },
      {
        ...npc,
        label: 'tools.watch',
        desk: 'npcWatch',
        icon: EarIcon,
      },
      {
        ...npc,
        label: 'tools.tokens',
        aside: true,
        icon: KeyRoundIcon,
        to: '/npcs',
        search: () => ({ tab: 'tokens', page: 1 }),
      },
    ],
  },
  {
    id: 'players',
    icon: UsersIcon,
    ...social,
    acts: 'social.moderate',
    marks: ['player'],
    routes: 'plain',
    tools: [
      {
        ...social,
        label: 'tools.players',
        icon: UserSearchIcon,
        to: '/players',
        search: () => ({ q: '', page: 1 }),
      },
      {
        ...social,
        label: 'tools.reports',
        desk: 'reports',
        icon: MessageSquareWarningIcon,
        to: '/moderation',
        search: tab('reports'),
      },
      {
        ...social,
        label: 'tools.sanctions',
        aside: true,
        desk: 'sanctions',
        icon: BanIcon,
        to: '/moderation',
        search: tab('sanctions'),
      },
      {
        service: 'social-management',
        permission: 'social.notify',
        label: 'tools.announce',
        desk: 'announce',
        icon: MegaphoneIcon,
      },
      {
        // Of people, by name: for who moderates them.
        service: simulation.service,
        permission: social.permission,
        label: 'tools.doings',
        desk: 'doings',
        icon: FootprintsIcon,
      },
      {
        ...social,
        label: 'tools.moderation',
        aside: true,
        icon: ShieldIcon,
        to: '/moderation',
        search: tab('overview'),
      },
      {
        ...persistence,
        label: 'tools.placeNames',
        aside: true,
        desk: 'placeNames',
        icon: MapPinnedIcon,
        to: '/exploration/names',
        search: () => ({ status: 'pending', page: 1 }),
      },
    ],
  },
  {
    id: 'nature',
    icon: PawPrintIcon,
    ...persistence,
    marks: ['herd', 'storm', 'lava', 'discovery'],
    also: ['village', 'player', 'npc'],
    routes: 'plain',
    layers: [
      { ...weather, id: 'weather', label: 'weather.weather', icon: WindIcon },
      { ...weather, id: 'temperature', label: 'weather.temperature', icon: ThermometerIcon },
      EVENTS,
    ],
    layer: 'weather',
    // Its herds are in its list; the explorer has no type for them yet.
    tools: [
      {
        ...simulation,
        permission: 'events.plan',
        label: 'tools.dustWall',
        icon: WindIcon,
        desk: 'dustWall',
      },
    ],
  },
  {
    id: 'objects',
    icon: BoxesIcon,
    ...persistence,
    marks: ['object', 'station', 'vehicle', 'depot', 'mine', 'rock'],
    routes: null,
    tools: [
      {
        ...persistence,
        label: 'tools.explorer',
        icon: ListTreeIcon,
        to: '/explorer',
        search: (body) => ({ parent: body ?? '', scope: 'level', page: 1 }),
      },
      {
        service: 'persistence',
        permission: 'persistence.write',
        label: 'tools.place',
        desk: 'build',
        icon: BlocksIcon,
      },
      {
        ...persistence,
        label: 'tools.build',
        aside: true,
        icon: HammerIcon,
        to: '/map/$uuid',
        ofBody: true,
      },
      {
        ...persistence,
        label: 'tools.orbit',
        aside: true,
        icon: OrbitIcon,
        to: '/orbit/$uuid',
        ofBody: true,
      },
      {
        service: 'persistence',
        permission: 'persistence.write',
        label: 'tools.importObjects',
        aside: true,
        icon: PackagePlusIcon,
        to: '/import',
        search: (body) => (body ? { parent: body } : {}),
      },
    ],
  },
];

/** The desks, whatever the subject they are under. */
export const DESKS = SUBJECTS.flatMap((s) =>
  s.tools.flatMap((tool) => (tool.desk && isDesk(tool.desk) ? [{ ...tool, desk: tool.desk }] : [])),
);

/** Where Nebula opens: the world for who tells its story, its people for who moderates them. */
export const openingSubject = (can: (permission: Permission) => boolean): SubjectId =>
  SUBJECTS.find((s) => s.acts && can(s.acts))?.id ?? 'territory';

export const subjectOf = (id: SubjectId): Subject =>
  SUBJECTS.find((s) => s.id === id) ?? (SUBJECTS[0] as Subject);

function tab(name: string) {
  return () => ({ tab: name });
}
