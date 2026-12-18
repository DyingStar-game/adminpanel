import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { LabelledField } from '@/components/molecules/LabelledField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useCan } from '@/hooks/useCan';
import { usePatchNpc } from '@/hooks/useNpcActions';
import {
  IdentityFormSchema,
  identityFormValues,
  identityPatch,
  writeError,
  type IdentityForm,
  type NpcDetail,
  type NpcFormError,
} from '@/lib/npcs';

interface NpcIdentityFormProps {
  npc: NpcDetail['npc'];
}

/**
 * Who an NPC is, the gateway's (ADR 0031, 0033): its names (the in-game name follows at its next
 * connection), planet and notes. Only the fields changed are sent; refusals are shown as worded.
 * Read only without `npc.manage`. How it lives (role, routine, places) is in its client's studio.
 */
export function NpcIdentityForm({ npc }: NpcIdentityFormProps) {
  const { t } = useTranslation();
  const manage = useCan()('npc.manage');
  const patch = usePatchNpc();
  const form = useForm<IdentityForm>({
    resolver: zodResolver(IdentityFormSchema),
    defaultValues: identityFormValues(npc),
    mode: 'onChange',
    disabled: !manage,
  });
  const values = useWatch({ control: form.control }) as IdentityForm;
  const errors = form.formState.errors;
  const message = (code: string | undefined) =>
    code ? t(`npcs.errors.${code as NpcFormError}`) : undefined;
  const changes = form.formState.isValid ? identityPatch(npc, values) : {};

  const submit = form.handleSubmit(async (valid) => {
    try {
      const saved = await patch.mutateAsync({ id: npc.id, patch: identityPatch(npc, valid) });
      toast.success(t('npcs.identity.saved', { name: saved?.npc.displayName ?? npc.displayName }));
      if (saved) form.reset(identityFormValues(saved.npc));
    } catch (error) {
      toast.error(writeError(error, t('npcs.unavailable')));
    }
  });
  const field = (name: keyof IdentityForm, label: string, hint?: string) => (
    <LabelledField
      id={`identity-${name}`}
      label={label}
      hint={hint}
      error={message(errors[name]?.message)}
      className="w-48"
    >
      <Input
        id={`identity-${name}`}
        aria-invalid={!!errors[name]}
        aria-describedby={`identity-${name}-message`}
        {...form.register(name)}
      />
    </LabelledField>
  );

  return (
    <form
      onSubmit={(event) => void submit(event)}
      aria-label={t('npcs.identity.title')}
      className="flex flex-col gap-3"
    >
      <h3 className="text-sm font-semibold">{t('npcs.identity.title')}</h3>
      <div className="flex flex-wrap gap-3">
        {field('firstName', t('npcs.fields.firstName'))}
        {field('lastName', t('npcs.fields.lastName'), t('npcs.identity.renameHint'))}
        {field('planet', t('npcs.fields.planet'), t('npcs.identity.planetHint'))}
      </div>
      <LabelledField
        id="identity-notes"
        label={t('npcs.fields.notes')}
        error={message(errors.notes?.message)}
      >
        <Textarea
          id="identity-notes"
          rows={3}
          aria-describedby="identity-notes-message"
          {...form.register('notes')}
        />
      </LabelledField>
      {manage && (
        <div className="flex justify-end">
          <Button
            type="submit"
            size="sm"
            disabled={!form.formState.isValid || !Object.keys(changes).length || patch.isPending}
          >
            {t('npcs.identity.save')}
          </Button>
        </div>
      )}
    </form>
  );
}
