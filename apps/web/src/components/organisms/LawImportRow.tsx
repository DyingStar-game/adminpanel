import { useTranslation } from 'react-i18next';
import { CircleCheckIcon, CircleXIcon, TriangleAlertIcon } from 'lucide-react';
import type { LawDraft, LawFinding } from '@dyingstar-admin/contracts/law';
import { LawFindings } from '@/components/organisms/LawFindings';
import { LawRules } from '@/components/organisms/LawRules';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { useLawText } from '@/hooks/useLawText';
import type { LawInFile } from '@/lib/lawFile';

interface LawImportRowProps {
  law: LawInFile;
  /** The law as it would be written here; null while a zone or a place is missing. */
  draft: LawDraft | null;
  /** What does not hold together; undefined while it is looked for. */
  findings: LawFinding[] | undefined;
  /** Why `law` refused it, in its words. */
  refusal: string | undefined;
  /** It spares somebody by an id of the server it comes from. */
  byId: boolean;
  taken: boolean;
  /** Whether it can be imported at all. */
  ready: boolean;
  /** Its id once it is written. */
  importedId: string | undefined;
  onTake: (taken: boolean) => void;
  onOpen: (id: string) => void;
}

/** A law of a file (ADR 0034): what is wrong with it here, its rules, whether to import it. */
export function LawImportRow({
  law,
  draft,
  findings,
  refusal,
  byId,
  taken,
  ready,
  importedId,
  onTake,
  onOpen,
}: LawImportRowProps) {
  const { t } = useTranslation();
  const text = useLawText();
  const title = text.local(law.title);
  const note = (message: string, refused = false) => {
    const Icon = refused ? CircleXIcon : TriangleAlertIcon;
    return (
      <p className="flex items-start gap-2 text-sm">
        <Icon
          aria-hidden
          className={`mt-0.5 size-4 shrink-0 ${refused ? 'text-destructive' : 'text-primary'}`}
        />
        {message}
      </p>
    );
  };
  return (
    <li className="flex flex-col gap-3 rounded-lg border p-4">
      <div className="flex items-center gap-3">
        {!importedId && (
          <Switch
            aria-label={t('laws.file.take', { title })}
            checked={taken && ready}
            disabled={!ready}
            onCheckedChange={onTake}
          />
        )}
        <span className="font-semibold">{title}</span>
        <span className="text-sm text-fg-3">{text.act(law.act)}</span>
        {importedId && (
          <span className="ml-auto flex items-center gap-2 text-sm">
            <CircleCheckIcon aria-hidden className="size-4 text-primary" />
            {t('laws.file.done')}
            <Button variant="outline" size="xs" onClick={() => onOpen(importedId)}>
              {t('laws.file.open')}
            </Button>
          </span>
        )}
      </div>
      {!importedId && (
        <>
          {!draft && note(t('laws.file.missing'), true)}
          {refusal && note(refusal, true)}
          {byId && note(t('laws.file.byId'))}
          {draft &&
            !refusal &&
            (findings ? (
              <LawFindings findings={findings} />
            ) : (
              <p className="text-sm text-fg-3">{t('laws.file.reviewing')}</p>
            ))}
        </>
      )}
      {draft && (
        <details className="text-sm">
          <summary className="cursor-pointer text-fg-3">{t('laws.file.rules')}</summary>
          <div className="pt-3">
            <LawRules
              law={{
                subjects: ['player'],
                scope: { type: 'all' },
                conditions: [],
                exemptions: [],
                detections: ['auto'],
                graceMinutes: 0,
                memoryDays: 30,
                ...draft,
                enforced: false,
                startsAt: new Date().toISOString(),
                endsAt: null,
                repealedBy: null,
              }}
            />
          </div>
        </details>
      )}
    </li>
  );
}
