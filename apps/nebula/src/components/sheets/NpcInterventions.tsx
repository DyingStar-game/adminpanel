import { useState } from 'react';
import { muteEnd } from '@/lib/npcModeration';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCan } from '@/hooks/useCan';
import { useNpcModeration } from '@/hooks/useNpcs';
import { useModerateNpc, type Intervention } from '@/hooks/useNpcActions';
import { useNebulaText } from '~/i18n';
import { InterventionLine } from '../InterventionLine';
import { ConfirmButton } from '../ConfirmButton';

const LAST = 5;
const QUIET_S = [600, 3600] as const;
/** They need a reason: the gateway refuses them without. */
const SANCTIONS = ['kick', 'quarantine', 'ban'] as const;

/** What holds an NPC back now, and what one may do to it at once, wherever its client runs. */
export function NpcInterventions({ id, name }: { id: string; name: string }) {
  const { n, locale } = useNebulaText();
  const can = useCan();
  const { data, isError } = useNpcModeration(id);
  const act = useModerateNpc();
  const [reason, setReason] = useState('');
  if (isError) return <p className="text-sm text-fg-2">{n('desk.unavailable')}</p>;
  if (!data) return null;
  const why = reason.trim();
  const run = (action: Intervention) =>
    act.mutate({ id, action }, { onSuccess: () => setReason('') });
  const until = muteEnd(data.mute?.until_s);
  const admin = can('npc.manage');
  const held = [
    ...(data.mute
      ? [
          {
            lift: 'unquiet' as const,
            text: until
              ? n('npc.held.quietUntil', { time: new Date(until).toLocaleTimeString(locale) })
              : n('npc.held.quiet'),
            may: true,
          },
        ]
      : []),
    ...(data.quarantined
      ? [{ lift: 'unquarantine' as const, text: n('npc.held.quarantined'), may: admin }]
      : []),
    ...(data.banned ? [{ lift: 'unban' as const, text: n('npc.held.banned'), may: admin }] : []),
  ];
  return (
    <section aria-label={n('npc.interventions')} className="flex flex-col gap-3">
      {held.map(({ lift, text, may }) => (
        <p key={lift} className="flex items-center justify-between gap-2 text-sm text-amber-400">
          {text}
          {may && (
            <Button size="sm" variant="outline" onClick={() => run({ kind: lift })}>
              {n('npc.lift')}
            </Button>
          )}
        </p>
      ))}
      <Input
        value={reason}
        maxLength={500}
        aria-label={n('npc.reason')}
        placeholder={n('npc.reason')}
        onChange={(event) => setReason(event.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        {!data.mute &&
          QUIET_S.map((durationS) => (
            <Button
              key={durationS}
              size="sm"
              variant="outline"
              disabled={act.isPending}
              onClick={() =>
                run({ kind: 'quiet', body: { durationS, ...(why ? { reason: why } : {}) } })
              }
            >
              {n('npc.quiet', { minutes: durationS / 60 })}
            </Button>
          ))}
        {data.remote && (
          <Button
            size="sm"
            variant="outline"
            disabled={act.isPending}
            onClick={() => run({ kind: 'stop', body: why ? { reason: why } : {} })}
          >
            {n('npc.stop')}
          </Button>
        )}
        {SANCTIONS.filter(
          (kind) =>
            (kind !== 'ban' || (admin && !data.banned)) &&
            (kind !== 'quarantine' || !data.quarantined) &&
            (kind !== 'kick' || data.remote),
        ).map((kind) => (
          <ConfirmButton
            key={kind}
            label={n(`npc.sanctions.${kind}`)}
            effect={n(`npc.effects.${kind}`, { name })}
            confirm={n(`npc.sanctions.${kind}`)}
            cancel={n('desk.back')}
            pending={act.isPending || !why}
            onConfirm={() => run({ kind, body: { reason: why } })}
          />
        ))}
      </div>
      {!why && <p className="text-xs text-fg-3">{n('npc.needsReason')}</p>}
      {act.isError && (
        <p role="alert" className="text-sm text-destructive">
          {n('npc.refused')}
        </p>
      )}
      {data.audit.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {data.audit.slice(0, LAST).map((entry) => (
            <li key={String(entry.id)}>
              <InterventionLine entry={entry} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
