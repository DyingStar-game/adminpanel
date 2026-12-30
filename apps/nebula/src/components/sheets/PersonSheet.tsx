import type { World } from '~/hooks/useWorld';
import type { Selection } from '~/stores/view';
import { NpcSheet } from './NpcSheet';
import { PlayerSheet } from './PlayerSheet';

/** Someone who is not on the map: found by name, or named by the journal. */
export function PersonSheet({ selection, world }: { selection: Selection; world: World }) {
  const { kind, id } = selection;
  if (kind === 'player') return <PlayerSheet key={id} id={id} name={null} where={null} />;
  if (kind === 'npc') return <NpcSheet key={id} id={id} mark={null} where={null} world={world} />;
  return null;
}
