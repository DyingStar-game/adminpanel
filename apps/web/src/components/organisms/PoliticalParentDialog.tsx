import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { zPoliticalEntityType, type PoliticalEntityType } from '@dyingstar-admin/contracts/social';
import { OptionSelect } from '@/components/molecules/OptionSelect';
import { TwoStepDialog } from '@/components/molecules/TwoStepDialog';
import { Label } from '@/components/ui/label';
import { useSetPoliticalParent } from '@/hooks/useOrganisationActions';
import { ApiError } from '@/lib/api';
import { levelsAbove } from '@/lib/organisations';
import { PoliticalEntityPicker } from './PoliticalEntityPicker';

const INDEPENDENT = 'independent';
const ParentFormSchema = z
  .object({
    level: z.union([zPoliticalEntityType, z.literal(INDEPENDENT)]),
    parent: z.object({ id: z.string(), name: z.string() }).nullable(),
  })
  .refine((form) => form.level === INDEPENDENT || form.parent !== null);
type ParentForm = z.infer<typeof ParentFormSchema>;

interface PoliticalParentDialogProps {
  entity: { id: string; name: string; type: PoliticalEntityType };
  /** What it belongs to today. */
  parent: { id: string; name: string; type: PoliticalEntityType } | null;
  onClose: () => void;
}

/**
 * Attaches a political entity to a higher one, of any level above its own, or makes it
 * independent: how communes, departments, regions and countries are put together.
 */
export function PoliticalParentDialog({ entity, parent, onClose }: PoliticalParentDialogProps) {
  const { t } = useTranslation();
  const attach = useSetPoliticalParent(entity.id);
  const [confirming, setConfirming] = useState(false);
  const levels = levelsAbove(entity.type);
  const form = useForm<ParentForm>({
    resolver: zodResolver(ParentFormSchema),
    defaultValues: {
      level: parent?.type ?? levels[0] ?? INDEPENDENT,
      parent: parent && { id: parent.id, name: parent.name },
    },
    mode: 'onChange',
  });
  const { level, parent: chosen } = useWatch({ control: form.control }) as ParentForm;
  const independent = level === INDEPENDENT;
  const next = independent ? null : (chosen?.id ?? null);
  const ready = independent || !!chosen?.id;
  const summary = independent
    ? t('organisations.manage.detachSummary', { name: entity.name })
    : t('organisations.manage.attachSummary', { name: entity.name, parent: chosen?.name ?? '' });

  const submit = form.handleSubmit(async () => {
    try {
      await attach.mutateAsync(next);
      toast.success(summary);
      onClose();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : t('moderation.unavailable'));
      setConfirming(false);
    }
  });

  return (
    <TwoStepDialog
      title={t('organisations.manage.attachTitle', { name: entity.name })}
      description={t('organisations.manage.attachHint')}
      confirming={confirming}
      summary={summary}
      canContinue={ready && next !== (parent?.id ?? null)}
      pending={attach.isPending}
      onContinue={() => setConfirming(true)}
      onBack={() => setConfirming(false)}
      onCancel={onClose}
      onSubmit={(event) => void submit(event)}
      labels={{
        cancel: t('confirm.cancel'),
        back: t('moderation.actions.back'),
        continue: t('moderation.actions.continue'),
        confirm: t('moderation.actions.confirm'),
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label>{t('organisations.manage.attachLevel')}</Label>
        <Controller
          control={form.control}
          name="level"
          render={({ field }) => (
            <OptionSelect<string>
              size="default"
              label={t('organisations.manage.attachLevel')}
              value={field.value}
              options={[
                ...levels.map((l) => ({ value: l, label: t(`moderation.player.political.${l}`) })),
                { value: INDEPENDENT, label: t('organisations.independent') },
              ]}
              onChange={(value) => {
                field.onChange(value);
                form.setValue('parent', null, { shouldValidate: true });
              }}
              className="w-64"
            />
          )}
        />
      </div>
      {!independent && (
        <Controller
          control={form.control}
          name="parent"
          render={({ field }) => (
            <PoliticalEntityPicker
              key={level}
              type={level}
              value={field.value?.id ?? null}
              onChange={field.onChange}
              label={t('organisations.parent')}
            />
          )}
        />
      )}
    </TwoStepDialog>
  );
}
