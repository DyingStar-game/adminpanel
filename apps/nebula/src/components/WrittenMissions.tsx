import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { ApiError } from '@/lib/api';
import { formatAmount } from '@/lib/economy';
import { useMissionDesk, useWrittenMissions } from '~/hooks/useWrittenMissions';
import { useNebulaText } from '~/i18n';
import type { Mark } from '~/lib/marks';
import { delayText } from '~/lib/words';
import { useView } from '~/stores/view';
import { ConfirmButton } from './ConfirmButton';
import { MissionEditor } from './MissionEditor';

/** The missions the staff wrote: those on offer, writing one, taking one back. */
export function WrittenMissions({ villages, now }: { villages: readonly Mark[]; now: number }) {
  const { n, locale } = useNebulaText();
  const can = useCan();
  const goTo = useView((s) => s.goTo);
  const { data: missions, isError } = useWrittenMissions();
  const { write, withdraw } = useMissionDesk();
  const [writing, setWriting] = useState(false);
  const failed = write.error ?? withdraw.error;
  const error = failed && (
    <p role="alert" className="text-sm text-destructive">
      {n(
        failed instanceof ApiError && failed.status === 409 ? 'written.refused' : 'written.failed',
      )}
    </p>
  );
  if (writing) {
    return (
      <>
        <MissionEditor
          villages={villages}
          pending={write.isPending}
          onSend={(mission) => write.mutate(mission, { onSuccess: () => setWriting(false) })}
          onClose={() => {
            write.reset();
            setWriting(false);
          }}
        />
        {error}
      </>
    );
  }
  return (
    <>
      <p className="text-sm text-fg-2">
        {n(
          isError ? 'events.unavailable' : missions?.length === 0 ? 'written.none' : 'written.lead',
        )}
      </p>
      <ul className="-mr-2 flex min-h-0 flex-col gap-3 overflow-y-auto pr-2">
        {missions?.map((m) => (
          <li key={m.missionId} className="flex flex-col gap-1">
            <button
              type="button"
              className="rounded-md text-left text-sm hover:text-link"
              onClick={() => goTo({ kind: 'village', id: m.villageId })}
            >
              {locale.startsWith('fr') ? m.titleFr : m.titleEn}
              <span className="block text-xs text-fg-3">
                {[
                  n('written.by', { name: m.issuerName }),
                  villages.find((v) => v.id === m.villageId)?.name,
                  m.steps.length > 1 ? n('written.steps', { count: m.steps.length }) : null,
                  n(m.taken ? 'written.taken' : 'written.waiting'),
                  n('written.until', {
                    time: delayText(n, Date.parse(m.expiresAt) / 1000 - now, locale),
                  }),
                  m.credits > 0 ? formatAmount(m.credits, 'credits', locale) : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </button>
            {can('events.plan') && (
              <ConfirmButton
                label={n('written.withdraw')}
                effect={n('written.withdrawEffect')}
                confirm={n('written.withdrawConfirm')}
                cancel={n('desk.back')}
                pending={withdraw.isPending}
                onConfirm={() => withdraw.mutate(m.missionId)}
              />
            )}
          </li>
        ))}
      </ul>
      {error}
      {can('events.plan') && villages.length > 0 && (
        <Button size="sm" className="self-start" onClick={() => setWriting(true)}>
          {n('written.write')}
        </Button>
      )}
    </>
  );
}
