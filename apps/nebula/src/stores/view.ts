import { create } from 'zustand';
import type { V } from '@dyingstar-admin/schemas';
import type { MarkKind } from '~/lib/marks';
import type { Placing } from '~/lib/placing';
import type { ZoneDraft } from '~/lib/zones';
import type { Family } from '~/lib/events';
import type { Moment } from '~/lib/past';
import type { PoliticalLevel } from '~/lib/powers';
import { SUBJECT_IDS, type OverlayId, type LayerId, type SubjectId } from '~/lib/subjects';

/** What is picked on the map: a thing drawn on the ground, a route, or a body. */
export type Selection = {
  kind:
    | MarkKind
    | 'route'
    | 'body'
    | 'power'
    | 'resource'
    | 'report'
    | 'placeName'
    | 'order'
    | 'law'
    | 'zone'
    | 'corporation'
    | 'note';
  id: string;
};

interface ViewState {
  /** The body looked at; null on the system's view. */
  bodyId: string | null;
  subject: SubjectId;
  selection: Selection | null;
  /** The resource villages and shortages are looked at by; every one of them by default. */
  resource: string | undefined;
  /** What each subject lays over its map; one not listed keeps the layer it opens with. */
  layers: Partial<Record<SubjectId, LayerId | null>>;
  /** The political level painted; null follows the zoom. */
  level: PoliticalLevel | null;
  /** The only level of the mines that shows; all of them when null. */
  floor: number | null;
  /** Whether the game servers' zones are drawn. */
  splitShown: boolean;
  showSplit: (shown: boolean) => void;
  /** Dots moving on the map (`lib/traffic.ts`). */
  life: boolean;
  /** Where one went back to in time, over the economy; null in the present. */
  moment: Moment | null;
  /** The one family of events looked at; null for all. */
  eventFamily: Family | null;
  /** An NPC waiting for the place to be sent to: the next place picked is it. */
  sending: { id: string; name: string } | null;
  /** What waits for someone and is being handled, over the subject's list. */
  desk: OverlayId | null;
  /** Where the camera should go; taken by the map once. */
  target: { markId: string } | { at: V; metresPerPixel: number } | 'everything' | null;
  /** The power whose laws are looked at; undefined for all. */
  lawsOf: string | undefined;
  /** A zone being drawn: the next click on the ground is its middle. */
  drawing: ZoneDraft | null;
  /** Something being placed on the ground, the same way. */
  placing: Placing | null;
  /** A note being left: the next click on the ground is its place. */
  noting: { at: V | null } | null;
  /** Where something is about to be had happen, once the ground is clicked. */
  aiming: { at: V | null } | null;
  aim: (aiming: { at: V | null } | null) => void;
  note: (noting: { at: V | null } | null) => void;
  /** Looks where a colleague does, whatever one had open. */
  accompany: (look: {
    bodyId: string;
    subject: string;
    selection: Selection | null;
    target: { at: V; metresPerPixel: number };
  }) => void;
  enterBody: (id: string) => void;
  leaveBody: () => void;
  setSubject: (subject: SubjectId) => void;
  select: (selection: Selection | null) => void;
  /** Selects a thing and brings the camera to it, or to the mark that stands for it. */
  goTo: (selection: Selection, subject?: SubjectId, markId?: string) => void;
  /** Steps back until everything the subject shows is in view. */
  seeAll: () => void;
  setResource: (resource: string | undefined) => void;
  /** Opens a resource's chain, from the ground to who uses it, over its villages. */
  follow: (resource: string) => void;
  /** Lays one over the subject at hand; null clears it. */
  setLayer: (layer: LayerId | null) => void;
  setLevel: (level: PoliticalLevel | null) => void;
  setFloor: (floor: number | null) => void;
  setLife: (life: boolean) => void;
  goBack: (moment: Moment | null) => void;
  setEventFamily: (family: Family | null) => void;
  send: (npc: { id: string; name: string } | null) => void;
  openDesk: (desk: OverlayId | null) => void;
  /** Opens the laws, of one power or of all. */
  showLaws: (power?: string) => void;
  draw: (zone: ZoneDraft | null) => void;
  place: (placing: Placing | null) => void;
  /** The ground was clicked, for what waits for a place. */
  pointAt: (at: V) => void;
  /** Selects what the map has no mark for, and brings the camera over it. */
  flyTo: (selection: Selection, at: V, metresPerPixel: number) => void;
  arrived: () => void;
}

/** Nothing waits for a click on the ground. */
const IDLE = { drawing: null, placing: null, noting: null, aiming: null };

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const useView = create<ViewState>()((set) => ({
  bodyId: null,
  subject: 'territory',
  selection: null,
  resource: undefined,
  layers: {},
  level: null,
  floor: null,
  splitShown: false,
  life: !reducedMotion(),
  moment: null,
  eventFamily: null,
  sending: null,
  desk: null,
  target: null,
  lawsOf: undefined,
  ...IDLE,
  enterBody: (bodyId) => set({ bodyId, selection: null, ...IDLE }),
  leaveBody: () =>
    set({
      bodyId: null,
      selection: null,
      moment: null,
      sending: null,
      target: null,
      ...IDLE,
    }),
  setSubject: (subject) => set({ subject, selection: null, moment: null, desk: null, ...IDLE }),
  select: (selection) => set({ selection }),
  goTo: (selection, subject, markId = selection.id) =>
    set({
      selection,
      target: { markId },
      ...(subject ? { subject, moment: null } : {}),
    }),
  seeAll: () => set({ target: 'everything' }),
  setResource: (resource) => set({ resource }),
  follow: (resource) =>
    set({
      subject: 'economy',
      resource,
      desk: null,
      selection: { kind: 'resource', id: resource },
    }),
  setLayer: (layer) => set((s) => ({ layers: { ...s.layers, [s.subject]: layer } })),
  setLevel: (level) => set({ level }),
  setFloor: (floor) => set({ floor }),
  showSplit: (splitShown) => set({ splitShown }),
  setLife: (life) => set({ life }),
  goBack: (moment) => set({ moment }),
  setEventFamily: (eventFamily) => set({ eventFamily }),
  send: (sending) => set({ sending }),
  openDesk: (desk) => set({ desk, selection: null, moment: null, ...IDLE }),
  showLaws: (lawsOf) =>
    set({
      lawsOf,
      subject: 'territory',
      desk: 'laws',
      selection: null,
      moment: null,
      ...IDLE,
    }),
  draw: (drawing) => set({ drawing }),
  place: (placing) => set({ placing }),
  note: (noting) => set({ noting }),
  aim: (aiming) => set({ aiming }),
  accompany: ({ subject, ...look }) =>
    set({
      ...look,
      ...IDLE,
      desk: null,
      moment: null,
      subject: SUBJECT_IDS.find((s) => s === subject) ?? 'territory',
    }),
  pointAt: (at) =>
    set((s) => ({
      ...(s.drawing ? { drawing: { ...s.drawing, at } } : {}),
      ...(s.placing ? { placing: { ...s.placing, at } } : {}),
      ...(s.noting ? { noting: { at } } : {}),
      ...(s.aiming ? { aiming: { at } } : {}),
    })),
  flyTo: (selection, at, metresPerPixel) => set({ selection, target: { at, metresPerPixel } }),
  arrived: () => set({ target: null }),
}));

/** The view as an address to share: `#body/subject/kind:id`. */
export const toHash = ({
  bodyId,
  subject,
  selection,
}: Pick<ViewState, 'bodyId' | 'subject' | 'selection'>) =>
  bodyId ? `${bodyId}/${subject}${selection ? `/${selection.kind}:${selection.id}` : ''}` : '';

export function fromHash(hash: string): Partial<ViewState> {
  const [bodyId, subject, picked] = hash.replace(/^#/, '').split('/');
  if (!bodyId) return {};
  const [kind, id] = (picked ?? '').split(':');
  const known = SUBJECT_IDS.find((s) => s === subject);
  return {
    bodyId,
    ...(known ? { subject: known } : {}),
    // The map is painted by the resource whose chain is open.
    ...(kind === 'resource' ? { resource: id } : {}),
    ...(kind && id
      ? { selection: { kind: kind as Selection['kind'], id }, target: { markId: id } }
      : {}),
  };
}
