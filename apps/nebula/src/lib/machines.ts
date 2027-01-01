import type { NebulaText, NebulaKey } from '~/i18n';

/** The kinds the game has today; another one goes by the name the game gives it. */
const KINDS = ['crusher', 'refinery', 'kiosk', 'teleporter', 'dispenser', 'depot'];

export const machineName = (n: NebulaText, kind: string) =>
  KINDS.includes(kind) ? n(`machines.kinds.${kind}` as NebulaKey) : kind;
