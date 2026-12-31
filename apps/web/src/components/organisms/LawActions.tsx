import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { Law } from '@dyingstar-admin/contracts/law';
import { WriteConfirm } from '@/components/molecules/WriteConfirm';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { useLawExport } from '@/hooks/useLawExport';
import { useAmendLaw, useRepealLaw } from '@/hooks/useLaws';
import { ApiError } from '@/lib/api';
import { lawState } from '@/lib/laws';

interface LawActionsProps {
  law: Law;
  onEdit: () => void;
  /** Opens the form of a new law, filled with this one. */
  onCopy: () => void;
  /** An amendment is a new version, with its own page. */
  onOpen: (id: string) => void;
}

type Action = 'enforce' | 'suspend' | 'repeal';

/**
 * What can be done to a law (ADR 0034): amend, copy, export, put in force or back on trial, repeal. A law in
 * force is the leads'; an old version or a law that is over can only be copied or exported.
 */
export function LawActions({ law, onEdit, onCopy, onOpen }: LawActionsProps) {
  const { t } = useTranslation();
  const lead = useCan()('law.enforce');
  const amend = useAmendLaw();
  const repeal = useRepealLaw();
  const exportLaws = useLawExport();
  const [asked, setAsked] = useState<Action | null>(null);
  const over = law.supersededBy !== null || ['ended', 'repealed'].includes(lawState(law));
  const mayTouch = !over && (lead || !law.enforced);

  const confirm = async (action: Action) => {
    setAsked(null);
    try {
      const after =
        action === 'repeal'
          ? await repeal.mutateAsync(law.id)
          : await amend.mutateAsync({ id: law.id, change: { enforced: action === 'enforce' } });
      toast.success(t(`laws.actions.done.${action}`));
      if (after && after.id !== law.id) onOpen(after.id);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : t('laws.unavailable'));
    }
  };
  const pending = amend.isPending || repeal.isPending;
  const ask = (action: Action, variant: 'default' | 'outline' | 'destructive') => (
    <Button variant={variant} size="sm" disabled={pending} onClick={() => setAsked(action)}>
      {t(`laws.actions.${action}`)}
    </Button>
  );

  return (
    <>
      <Button variant="outline" size="sm" onClick={onCopy}>
        {t('laws.actions.copy')}
      </Button>
      <Button
        variant="outline"
        size="sm"
        disabled={!exportLaws}
        onClick={() => exportLaws?.([law])}
      >
        {t('laws.actions.export')}
      </Button>
      {mayTouch && (
        <>
          <Button variant="outline" size="sm" onClick={onEdit}>
            {t('laws.actions.edit')}
          </Button>
          {lead && (law.enforced ? ask('suspend', 'outline') : ask('enforce', 'default'))}
          {ask('repeal', 'destructive')}
        </>
      )}
      {asked && (
        <WriteConfirm
          open
          destructive={asked === 'repeal'}
          title={t(`laws.actions.ask.${asked}`)}
          description={<p>{t(`laws.actions.text.${asked}`)}</p>}
          confirmLabel={t(`laws.actions.${asked}`)}
          cancelLabel={t('confirm.cancel')}
          onConfirm={() => void confirm(asked)}
          onCancel={() => setAsked(null)}
        />
      )}
    </>
  );
}
