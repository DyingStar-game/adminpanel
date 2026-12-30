import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import {
  GRANTABLE_SERVICES,
  MAX_TOKEN_NPCS,
  type GatewayTokenListed,
} from '@dyingstar-admin/contracts/npc';
import { MonoText } from '@/components/atoms/MonoText';
import { DataTable, type Column } from '@/components/molecules/DataTable';
import { LabelledField } from '@/components/molecules/LabelledField';
import { OptionSelect } from '@/components/molecules/OptionSelect';
import { ServiceNotice } from '@/components/molecules/ServiceNotice';
import { TypedConfirmDialog } from '@/components/molecules/TypedConfirmDialog';
import { WriteConfirm } from '@/components/molecules/WriteConfirm';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useCan } from '@/hooks/useCan';
import {
  useCreateGatewayToken,
  useDeleteGatewayToken,
  usePatchGatewayToken,
  useRotateGatewayToken,
} from '@/hooks/useNpcActions';
import { useGatewayTokens } from '@/hooks/useNpcs';
import { formatDateTime } from '@/lib/format';
import {
  TOKEN_DEFAULTS,
  tokenCreateBody,
  TokenFormSchema,
  tokenFormValues,
  tokenPatch,
  type Grant,
  type TokenForm,
} from '@/lib/npcModeration';
import { npcErrorKey, writeError, type NpcFormError } from '@/lib/npcs';
import { copyText } from '@/lib/browser';

type Open =
  | { kind: 'create' }
  | { kind: 'edit'; token: GatewayTokenListed }
  | { kind: 'rotate'; token: GatewayTokenListed }
  | { kind: 'delete'; token: GatewayTokenListed }
  | { kind: 'key'; label: string; key: string }
  | null;

/**
 * The gateway tokens (ADR 0033): the NPC clients' keys — each its label, NPCs held out of its
 * limit, how many are in game, vehicles, the game services it grants (read or write), the
 * cluster client's marked. `npc.manage` creates one (its key shown this once, to copy), changes
 * its limit and grants (its NPCs' channels then close), rotates its key (shown once) or deletes it
 * with its NPCs (typed confirmation). Its NPCs open in the roster.
 */
export function NpcTokens({ onOpenToken }: { onOpenToken: (id: string) => void }) {
  const { t, i18n } = useTranslation();
  const manage = useCan()('npc.manage');
  const tokens = useGatewayTokens();
  const rotate = useRotateGatewayToken();
  const remove = useDeleteGatewayToken();
  const [open, setOpen] = useState<Open>(null);

  const rotateKey = async (token: GatewayTokenListed) => {
    try {
      const done = await rotate.mutateAsync(token.id);
      setOpen(done ? { kind: 'key', label: token.label, key: done.key } : null);
    } catch (error) {
      setOpen(null);
      toast.error(writeError(error, t('npcs.unavailable')));
    }
  };
  const deleteToken = async (token: GatewayTokenListed) => {
    try {
      await remove.mutateAsync(token.id);
      toast.success(t('npcs.tokens.deleted', { label: token.label }));
    } catch (error) {
      toast.error(writeError(error, t('npcs.unavailable')));
    }
    setOpen(null);
  };

  const columns: Column<GatewayTokenListed>[] = [
    {
      key: 'label',
      header: t('npcs.tokens.label'),
      cell: (tk) => (
        <span className="flex items-center gap-1.5">
          <button
            type="button"
            className="text-left text-link hover:underline"
            onClick={() => onOpenToken(tk.id)}
          >
            {tk.label}
          </button>
          {tk.provisioned && <Badge variant="secondary">{t('npcs.tokens.provisioned')}</Badge>}
        </span>
      ),
    },
    {
      key: 'npcs',
      header: t('npcs.tokens.npcs'),
      cell: (tk) => `${tk.npcs.length} / ${tk.maxNpcs}`,
    },
    { key: 'connected', header: t('npcs.tokens.connected'), cell: (tk) => tk.connected },
    {
      key: 'vehicles',
      header: t('npcs.tokens.vehicles'),
      cell: (tk) => t(tk.vehicles ? 'npcs.yes' : 'npcs.no'),
    },
    {
      key: 'services',
      header: t('npcs.tokens.services'),
      cell: (tk) =>
        Object.keys(tk.services).length ? (
          <span className="flex flex-wrap gap-1">
            {Object.entries(tk.services).map(([service, grant]) => (
              <Badge key={service} variant={grant === 'write' ? 'default' : 'outline'}>
                {service} · {t(`npcs.tokens.grants.${grant}`)}
              </Badge>
            ))}
          </span>
        ) : (
          <span className="text-fg-3">{t('npcs.none')}</span>
        ),
    },
    {
      key: 'created',
      header: t('npcs.tokens.created'),
      cell: (tk) => (
        <span className="flex flex-col">
          {formatDateTime(tk.createdAt, i18n.language)}
          <span className="text-xs text-fg-3">{tk.createdBy ?? t('npcs.none')}</span>
        </span>
      ),
    },
    ...(manage
      ? [
          {
            key: 'actions',
            header: '',
            className: 'text-right',
            cell: (tk: GatewayTokenListed) => (
              <span className="flex justify-end gap-1">
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => setOpen({ kind: 'edit', token: tk })}
                >
                  {t('npcs.tokens.edit')}
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => setOpen({ kind: 'rotate', token: tk })}
                >
                  {t('npcs.tokens.rotate')}
                </Button>
                <Button
                  size="xs"
                  variant="destructive"
                  disabled={tk.provisioned}
                  onClick={() => setOpen({ kind: 'delete', token: tk })}
                >
                  {t('npcs.tokens.delete')}
                </Button>
              </span>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-fg-3">{t('npcs.tokens.lead')}</p>
        {manage && (
          <Button size="sm" onClick={() => setOpen({ kind: 'create' })}>
            {t('npcs.tokens.new')}
          </Button>
        )}
      </div>
      {tokens.isError ? (
        <ServiceNotice message={t(npcErrorKey(tokens.error))} />
      ) : (
        <DataTable
          label={t('npcs.tokens.title')}
          columns={columns}
          rows={tokens.data?.items ?? []}
          rowKey={(tk) => tk.id}
          empty={tokens.isPending ? t('npcs.loading') : t('npcs.tokens.empty')}
        />
      )}
      {(open?.kind === 'create' || open?.kind === 'edit') && (
        <TokenDialog
          token={open.kind === 'edit' ? open.token : null}
          onClose={() => setOpen(null)}
          onKey={(label, key) => setOpen({ kind: 'key', label, key })}
        />
      )}
      {open?.kind === 'rotate' && (
        <WriteConfirm
          open
          title={t('npcs.tokens.rotateTitle', { label: open.token.label })}
          description={<p>{t('npcs.tokens.rotateText')}</p>}
          confirmLabel={t('npcs.tokens.rotate')}
          cancelLabel={t('confirm.cancel')}
          onConfirm={() => void rotateKey(open.token)}
          onCancel={() => setOpen(null)}
        />
      )}
      {open?.kind === 'delete' && (
        <TypedConfirmDialog
          title={t('npcs.tokens.deleteTitle', { label: open.token.label })}
          description={<p>{t('npcs.tokens.deleteText', { count: open.token.npcs.length })}</p>}
          word={t('npcs.remove.word')}
          prompt={t('npcs.remove.typePrompt', { word: t('npcs.remove.word') })}
          confirmLabel={t('npcs.tokens.delete')}
          cancelLabel={t('confirm.cancel')}
          pending={remove.isPending}
          onConfirm={() => void deleteToken(open.token)}
          onCancel={() => setOpen(null)}
        />
      )}
      {open?.kind === 'key' && (
        <Dialog open onOpenChange={(o) => !o && setOpen(null)}>
          <DialogContent className="sm:max-w-140">
            <DialogHeader>
              <DialogTitle>{t('npcs.tokens.keyTitle', { label: open.label })}</DialogTitle>
              <DialogDescription>{t('npcs.tokens.keyText')}</DialogDescription>
            </DialogHeader>
            <MonoText className="rounded-lg border p-3 break-all select-all">{open.key}</MonoText>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  void copyText(open.key);
                  toast.success(t('npcs.tokens.copied'));
                }}
              >
                {t('npcs.tokens.copy')}
              </Button>
              <Button onClick={() => setOpen(null)}>{t('npcs.tokens.keySaved')}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function TokenDialog({
  token,
  onClose,
  onKey,
}: {
  token: GatewayTokenListed | null;
  onClose: () => void;
  onKey: (label: string, key: string) => void;
}) {
  const { t } = useTranslation();
  const create = useCreateGatewayToken();
  const patch = usePatchGatewayToken();
  const form = useForm<TokenForm>({
    resolver: zodResolver(TokenFormSchema),
    defaultValues: token ? tokenFormValues(token) : TOKEN_DEFAULTS,
    mode: 'onChange',
  });
  const errors = form.formState.errors;
  const message = (code: string | undefined) =>
    code ? t(`npcs.errors.${code as NpcFormError}`) : undefined;

  const submit = form.handleSubmit(async (valid) => {
    try {
      if (token) {
        await patch.mutateAsync({ id: token.id, patch: tokenPatch(token, valid) });
        toast.success(t('npcs.tokens.saved', { label: token.label }));
        onClose();
      } else {
        const done = await create.mutateAsync(tokenCreateBody(valid));
        if (done) onKey(done.token.label, done.key);
      }
    } catch (error) {
      toast.error(writeError(error, t('npcs.unavailable')));
    }
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-120">
        <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>
              {token
                ? t('npcs.tokens.editTitle', { label: token.label })
                : t('npcs.tokens.newTitle')}
            </DialogTitle>
            <DialogDescription>
              {token ? t('npcs.tokens.editHint') : t('npcs.tokens.newHint')}
            </DialogDescription>
          </DialogHeader>
          {!token && (
            <LabelledField
              id="token-label"
              label={t('npcs.tokens.label')}
              error={message(errors.label?.message)}
            >
              <Input
                id="token-label"
                aria-describedby="token-label-message"
                {...form.register('label')}
              />
            </LabelledField>
          )}
          <div className="flex flex-wrap items-end gap-4">
            <LabelledField
              id="token-max"
              label={t('npcs.tokens.maxNpcs', { max: MAX_TOKEN_NPCS })}
              error={message(errors.maxNpcs?.message)}
              className="w-44"
            >
              <Input
                id="token-max"
                type="number"
                min={1}
                max={MAX_TOKEN_NPCS}
                aria-describedby="token-max-message"
                {...form.register('maxNpcs', { valueAsNumber: true })}
              />
            </LabelledField>
            <div className="flex items-center gap-2 pb-2">
              <Controller
                control={form.control}
                name="vehicles"
                render={({ field }) => (
                  <Switch
                    id="token-vehicles"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
              />
              <Label htmlFor="token-vehicles">{t('npcs.tokens.vehicles')}</Label>
            </div>
          </div>
          <fieldset className="flex flex-col gap-2 rounded-lg border p-3">
            <legend className="px-1 text-xs text-fg-3">{t('npcs.tokens.services')}</legend>
            {GRANTABLE_SERVICES.map((service) => (
              <div key={service} className="flex items-center justify-between gap-3">
                <span className="text-sm">{service}</span>
                <Controller
                  control={form.control}
                  name={`services.${service}`}
                  render={({ field }) => (
                    <OptionSelect<Grant>
                      label={t('npcs.tokens.grantOf', { service })}
                      value={field.value}
                      options={(['none', 'read', 'write'] as const).map((g) => ({
                        value: g,
                        label: t(`npcs.tokens.grants.${g}`),
                      }))}
                      onChange={field.onChange}
                      className="w-36"
                    />
                  )}
                />
              </div>
            ))}
          </fieldset>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t('confirm.cancel')}
            </Button>
            <Button
              type="submit"
              disabled={!form.formState.isValid || create.isPending || patch.isPending}
            >
              {token ? t('npcs.tokens.save') : t('npcs.tokens.create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
