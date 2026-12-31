import type { z } from 'zod';
import type { zModerationAudit } from '@dyingstar-admin/contracts/npc';
import { useNebulaText } from '~/i18n';
import { ago, readable } from '~/lib/words';

const KINDS = [
  'quiet',
  'unquiet',
  'move',
  'stop',
  'kick',
  'quarantine',
  'unquarantine',
  'ban_worker',
  'unban_worker',
  'memory_read',
  'forget',
  'dialogue',
] as const;

/** Something done to an NPC: what, by whom, when and why, and to which one in a common list. */
export function InterventionLine({
  entry,
  on,
}: {
  entry: z.infer<typeof zModerationAudit>;
  on?: string;
}) {
  const { n, locale } = useNebulaText();
  const id = entry.kind.replace(/^mod_/, '');
  const kind = KINDS.find((k) => k === id);
  const text = (value: unknown) => (typeof value === 'string' && value ? value : null);
  const reason = text(entry.data.reason) ?? text(entry.data.detail);
  return (
    <span className="block text-sm">
      <span className="block truncate">
        {kind ? n(`npc.kinds.${kind}`) : readable(id)}
        {on && ` · ${on}`}
      </span>
      {reason && <span className="block text-fg-2">« {reason} »</span>}
      <span className="block text-xs text-fg-3">
        {text(entry.data.moderator) ?? entry.moderatorId.slice(0, 8)} · {ago(entry.ts, locale)}
      </span>
    </span>
  );
}
