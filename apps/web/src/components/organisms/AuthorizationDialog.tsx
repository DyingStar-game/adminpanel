import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { LabelledField } from '@/components/molecules/LabelledField';
import { OptionSelect } from '@/components/molecules/OptionSelect';
import { TwoStepDialog } from '@/components/molecules/TwoStepDialog';
import { HolderField } from '@/components/organisms/HolderField';
import { Input } from '@/components/ui/input';
import { useGrantAuthorization } from '@/hooks/useLaws';
import { useLawText } from '@/hooks/useLawText';
import { ApiError } from '@/lib/api';
import {
  AuthorizationFormSchema,
  authorizationToGrant,
  HOLDER_TYPES,
  hasId,
  type AuthorizationForm,
} from '@/lib/lawAuthorizations';
import type { FormError } from '@/lib/laws';

interface AuthorizationDialogProps {
  authorityId?: string | undefined;
  onClose: () => void;
}

/** Authorises someone, a corporation or everybody of a kind (ADR 0034): the laws naming it spare them. */
export function AuthorizationDialog({ authorityId, onClose }: AuthorizationDialogProps) {
  const { t } = useTranslation();
  const text = useLawText();
  const grant = useGrantAuthorization();
  const [confirming, setConfirming] = useState(false);
  const form = useForm<AuthorizationForm>({
    resolver: zodResolver(AuthorizationFormSchema),
    defaultValues: {
      authorityId: authorityId ?? text.topAuthority ?? '',
      code: '',
      holderType: 'player',
      holderId: '',
      holderName: '',
      note: '',
      endsAt: '',
    },
    mode: 'onChange',
  });
  const values = useWatch({ control: form.control }) as AuthorizationForm;
  const { holderType } = values;
  const errors = form.formState.errors;
  const message = (field: keyof AuthorizationForm) => {
    const code = errors[field]?.message as FormError | undefined;
    return code && t(`laws.form.errors.${code}`);
  };
  const submit = form.handleSubmit(async (valid) => {
    try {
      await grant.mutateAsync(authorizationToGrant(valid));
      toast.success(t('laws.authorizations.granted'));
      onClose();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : t('laws.unavailable'));
      setConfirming(false);
    }
  });
  const input = (
    field: 'code' | 'note' | 'endsAt' | 'holderName',
    type = 'text',
    hint?: string,
  ) => (
    <LabelledField
      id={`authorization-${field}`}
      label={t(`laws.authorizations.${field}`)}
      hint={hint}
      error={message(field)}
    >
      <Input
        id={`authorization-${field}`}
        type={type}
        aria-invalid={!!errors[field]}
        aria-describedby={`authorization-${field}-message`}
        {...form.register(field)}
      />
    </LabelledField>
  );

  return (
    <TwoStepDialog
      title={t('laws.authorizations.give')}
      description={t('laws.authorizations.lead')}
      confirming={confirming}
      summary={t('laws.authorizations.summary', {
        code: values.code,
        holder: t(`laws.holder.${values.holderType}`),
        id: hasId(holderType)
          ? holderType === 'power'
            ? text.authorityName(values.holderId)
            : values.holderId
          : values.holderName,
        authority: text.authorityName(values.authorityId),
      })}
      canContinue={form.formState.isValid}
      pending={grant.isPending}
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
      <LabelledField id="authorization-authority" label={t('laws.columns.authority')}>
        <Controller
          control={form.control}
          name="authorityId"
          render={({ field }) => (
            <OptionSelect<string>
              size="default"
              label={t('laws.columns.authority')}
              value={field.value || undefined}
              options={text.authorities.map((a) => ({ value: a.id, label: a.name }))}
              onChange={field.onChange}
              className="w-full"
            />
          )}
        />
      </LabelledField>
      {input('code', 'text', t('laws.authorizations.codeHint'))}
      <LabelledField id="authorization-type" label={t('laws.authorizations.holder')}>
        <Controller
          control={form.control}
          name="holderType"
          render={({ field }) => (
            <OptionSelect<AuthorizationForm['holderType']>
              size="default"
              label={t('laws.authorizations.holder')}
              value={field.value}
              options={HOLDER_TYPES.map((v) => ({
                value: v,
                label: t(`laws.holder.${v}`),
              }))}
              onChange={(type) => {
                field.onChange(type);
                form.setValue('holderId', '', { shouldValidate: true });
              }}
            />
          )}
        />
      </LabelledField>
      {hasId(holderType) && (
        <Controller
          control={form.control}
          name="holderId"
          render={({ field }) => (
            <HolderField
              id="authorization-holder"
              type={holderType}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      )}
      {holderType === 'office' && input('holderName', 'text', t('laws.authorizations.officeHint'))}
      {input('endsAt', 'datetime-local', t('laws.authorizations.endsHint'))}
      {input('note')}
    </TwoStepDialog>
  );
}
