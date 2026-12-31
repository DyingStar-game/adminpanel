import { useState } from 'react';
import type { ReportView } from '@dyingstar-admin/contracts/social';
import type { ReportAction } from '@dyingstar-admin/schemas';
import { Textarea } from '@/components/ui/textarea';
import { useCan } from '@/hooks/useCan';
import { useReportsAction } from '~/hooks/useDesk';
import { useNebulaText } from '~/i18n';
import { actionsOn } from '~/lib/reports';
import { ConfirmButton } from '../ConfirmButton';

const NOTE_MAX = 1000;

/** What one does with the reports ticked, all at once, its effect read before the second click. */
export function CaseActions({ reports, name }: { reports: readonly ReportView[]; name: string }) {
  const { n } = useNebulaText();
  const can = useCan();
  const act = useReportsAction();
  const [note, setNote] = useState('');
  const offered = actionsOn(reports, can);
  const decides = offered.some(({ action }) => action === 'resolved');
  // An escalation keeps no note.
  const send = (action: ReportAction, ids: number[]) =>
    act.mutate(
      { ids, action, ...(note.trim() && action !== 'escalate' ? { note: note.trim() } : {}) },
      { onSuccess: (result) => result?.failed.length === 0 && setNote('') },
    );
  const refused = act.data?.failed.length ?? 0;
  return (
    <div className="flex flex-col gap-2">
      {decides && (
        <Textarea
          value={note}
          maxLength={NOTE_MAX}
          placeholder={n('desk.note')}
          aria-label={n('desk.note')}
          onChange={(event) => setNote(event.target.value)}
        />
      )}
      <div className="flex flex-wrap gap-2">
        {offered.map(({ action, ids }) => (
          <ConfirmButton
            key={action}
            label={
              reports.length > 1
                ? n('desk.onSeveral', { action: n(`desk.actions.${action}`), count: ids.length })
                : n(`desk.actions.${action}`)
            }
            effect={n(`desk.effects.${action}`, { count: ids.length, name })}
            confirm={n(`desk.actions.${action}`)}
            cancel={n('desk.back')}
            pending={act.isPending}
            onConfirm={() => send(action, ids)}
          />
        ))}
      </div>
      {(act.isError || refused > 0) && (
        <p role="alert" className="text-sm text-destructive">
          {act.isError ? n('desk.failed') : n('desk.someFailed', { count: refused })}
        </p>
      )}
    </div>
  );
}
