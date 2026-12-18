import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { zGetRemoteMemoriesResponse, type zModerationAudit } from '@dyingstar-admin/contracts/npc';
import { MonoText } from '@/components/atoms/MonoText';
import { DataTable, type Column } from '@/components/molecules/DataTable';
import { LabelledField } from '@/components/molecules/LabelledField';
import { OptionSelect } from '@/components/molecules/OptionSelect';
import { ServiceNotice } from '@/components/molecules/ServiceNotice';
import { WriteConfirm } from '@/components/molecules/WriteConfirm';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useCan } from '@/hooks/useCan';
import { useModerateNpc, type Intervention } from '@/hooks/useNpcActions';
import { useNpcModeration } from '@/hooks/useNpcs';
import { apiGet } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import {
  DIALOGUE_DEFAULTS,
  dialogueBody,
  DialogueFormSchema,
  MOVE_DEFAULTS,
  moveBody,
  MoveFormSchema,
  muteEnd,
  QUIET_DEFAULTS,
  quietBody,
  QuietFormSchema,
  SanctionFormSchema,
  type DialogueForm,
  type MoveForm,
  type QuietForm,
  type SanctionForm,
} from '@/lib/npcModeration';
import { npcErrorKey, writeError, type NpcFormError } from '@/lib/npcs';

interface NpcModerationProps {
  npc: { id: string; displayName: string };
}

/**
 * Interventions on an NPC in game, wherever its client runs (ADR 0033, NPC_GATEWAY.md): its
 * silence, sanctions and client connection, and the last interventions, audited by the gateway.
 * `npc.moderate` silences it (a moderator for 1 h at most) or lifts it, sends it home, to a place
 * it sees or to a position, stops it, kicks, quarantines or bans it (a reason required; lifting a
 * sanction, and banning, are an admin's: the gateway refuses the others), reads its memory as its
 * client says it, has it forget, and gives it a game master's dialogue.
 */
export function NpcModeration({ npc }: NpcModerationProps) {
  const { t, i18n } = useTranslation();
  const moderate = useCan()('npc.moderate');
  const status = useNpcModeration(npc.id);
  const act = useModerateNpc();
  const [lifting, setLifting] = useState<'unquiet' | 'unquarantine' | 'unban' | null>(null);
  const [reading, setReading] = useState(false);
  const memories = useQuery({
    queryKey: ['npc', 'npc', npc.id, 'memories'],
    queryFn: () =>
      apiGet(
        `/api/npc/npcs/${encodeURIComponent(npc.id)}/remote/memories`,
        zGetRemoteMemoriesResponse,
      ),
    enabled: reading,
    staleTime: Infinity,
  });
  const date = (iso: string | null) =>
    iso ? formatDateTime(iso, i18n.language) : t('npcs.moderation.untilLifted');

  const run = async (action: Intervention) => {
    try {
      const done = await act.mutateAsync({ id: npc.id, action });
      const outcome = done && 'outcome' in done ? String(done.outcome) : 'done';
      toast.success(
        t('npcs.moderation.done', { what: t(`npcs.moderation.kinds.${action.kind}`), outcome }),
      );
      return true;
    } catch (error) {
      toast.error(writeError(error, t('npcs.unavailable')));
      return false;
    }
  };

  if (status.isError) return <ServiceNotice message={t(npcErrorKey(status.error))} />;
  const s = status.data;
  const columns: Column<z.infer<typeof zModerationAudit>>[] = [
    {
      key: 'ts',
      header: t('npcs.moderation.when'),
      cell: (a) => formatDateTime(a.ts, i18n.language),
    },
    {
      key: 'kind',
      header: t('npcs.moderation.kind'),
      cell: (a) => <MonoText>{a.kind.replace(/^mod_/, '')}</MonoText>,
    },
    {
      key: 'by',
      header: t('npcs.moderation.by'),
      cell: (a) => String(a.data.moderator ?? a.moderatorId),
    },
    {
      key: 'outcome',
      header: t('npcs.moderation.outcome'),
      cell: (a) => String(a.data.outcome ?? ''),
    },
    {
      key: 'reason',
      header: t('npcs.moderation.reason'),
      cell: (a) => String(a.data.reason ?? a.data.detail ?? ''),
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 rounded-lg border p-4 md:grid-cols-2 xl:grid-cols-4">
        <Fact label={t('npcs.moderation.client')}>
          {s?.remote ? (
            <span className="flex flex-wrap items-center gap-1.5">
              <Badge>{t('npcs.moderation.connected')}</Badge>
              {s.remote.version && <MonoText tone="muted">{s.remote.version}</MonoText>}
            </span>
          ) : (
            <span className="text-fg-3">{t('npcs.moderation.notConnected')}</span>
          )}
        </Fact>
        <Fact label={t('npcs.moderation.silence')}>
          {s?.mute ? (
            <span className="flex flex-col">
              <span>
                {t('npcs.moderation.silencedUntil', { date: date(muteEnd(s.mute.until_s)) })}
              </span>
              <span className="text-xs text-fg-3">
                {s.mute.by}
                {s.mute.reason ? ` · ${s.mute.reason}` : ''}
              </span>
            </span>
          ) : (
            <span className="text-fg-3">{t('npcs.none')}</span>
          )}
        </Fact>
        <Fact label={t('npcs.moderation.quarantine')}>
          {s?.quarantined ? <Badge variant="destructive">{t('npcs.yes')}</Badge> : t('npcs.no')}
        </Fact>
        <Fact label={t('npcs.moderation.ban')}>
          {s?.banned ? <Badge variant="destructive">{t('npcs.yes')}</Badge> : t('npcs.no')}
        </Fact>
      </dl>

      {moderate && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <QuietCard
            muted={!!s?.mute}
            onQuiet={(body) => run({ kind: 'quiet', body })}
            onLift={() => setLifting('unquiet')}
          />
          <MoveCard
            inGame={!!s?.remote}
            onMove={(body) => run({ kind: 'move', body })}
            onStop={() => run({ kind: 'stop', body: {} })}
          />
          <SanctionCard
            quarantined={!!s?.quarantined}
            banned={!!s?.banned}
            onSanction={(form) => run({ kind: form.kind, body: { reason: form.reason } })}
            onLift={setLifting}
          />
          <DialogueCard inGame={!!s?.remote} onSend={(body) => run({ kind: 'dialogue', body })} />
        </div>
      )}

      {moderate && (
        <section className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold">{t('npcs.moderation.memory')}</h3>
            <Button
              size="xs"
              variant="outline"
              disabled={!s?.remote}
              onClick={() => (reading ? void memories.refetch() : setReading(true))}
            >
              {t('npcs.moderation.readMemory')}
            </Button>
            <Button
              size="xs"
              variant="ghost"
              disabled={!s?.remote}
              onClick={() => void run({ kind: 'forget', body: {} })}
            >
              {t('npcs.moderation.forgetAll')}
            </Button>
          </div>
          <p className="text-xs text-fg-3">{t('npcs.moderation.memoryHint')}</p>
          {reading &&
            (memories.isError ? (
              <ServiceNotice message={writeError(memories.error, t('npcs.unavailable'))} />
            ) : (
              <pre className="max-h-64 overflow-auto rounded-lg border p-3 font-mono text-2xs">
                {memories.data ? JSON.stringify(memories.data, null, 2) : t('npcs.loading')}
              </pre>
            ))}
        </section>
      )}

      <DataTable
        label={t('npcs.moderation.audit')}
        columns={columns}
        rows={s?.audit ?? []}
        rowKey={(a) => String(a.id)}
        empty={status.isPending ? t('npcs.loading') : t('npcs.moderation.noAudit')}
      />

      {lifting && (
        <WriteConfirm
          open
          title={t(`npcs.moderation.liftTitle.${lifting}`, { name: npc.displayName })}
          description={<p>{t('npcs.moderation.liftText')}</p>}
          confirmLabel={t(`npcs.moderation.kinds.${lifting}`)}
          cancelLabel={t('confirm.cancel')}
          onConfirm={() => {
            const kind = lifting;
            setLifting(null);
            void run({ kind });
          }}
          onCancel={() => setLifting(null)}
        />
      )}
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-2xs tracking-wider text-fg-3 uppercase">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

function useMessage() {
  const { t } = useTranslation();
  return (code: string | undefined) =>
    code ? t(`npcs.errors.${code as NpcFormError}`) : undefined;
}

function QuietCard({
  muted,
  onQuiet,
  onLift,
}: {
  muted: boolean;
  onQuiet: (body: ReturnType<typeof quietBody>) => Promise<boolean>;
  onLift: () => void;
}) {
  const { t } = useTranslation();
  const message = useMessage();
  const form = useForm<QuietForm>({
    resolver: zodResolver(QuietFormSchema),
    defaultValues: QUIET_DEFAULTS,
    mode: 'onChange',
  });
  const errors = form.formState.errors;
  const submit = form.handleSubmit(async (valid) => {
    if (await onQuiet(quietBody(valid))) form.reset(QUIET_DEFAULTS);
  });
  return (
    <form
      onSubmit={(e) => void submit(e)}
      aria-label={t('npcs.moderation.silence')}
      className="flex flex-col gap-3 rounded-lg border p-3"
    >
      <h3 className="text-sm font-semibold">{t('npcs.moderation.silence')}</h3>
      <div className="flex flex-wrap items-end gap-3">
        <LabelledField
          id="quiet-minutes"
          label={t('npcs.moderation.minutes')}
          hint={t('npcs.moderation.minutesHint')}
          error={message(errors.minutes?.message)}
          className="w-40"
        >
          <Input
            id="quiet-minutes"
            type="number"
            min={1}
            aria-describedby="quiet-minutes-message"
            {...form.register('minutes', { valueAsNumber: true })}
          />
        </LabelledField>
        <LabelledField
          id="quiet-reason"
          label={t('npcs.moderation.reason')}
          error={message(errors.reason?.message)}
          className="min-w-48 flex-1"
        >
          <Input
            id="quiet-reason"
            aria-describedby="quiet-reason-message"
            {...form.register('reason')}
          />
        </LabelledField>
      </div>
      <div className="flex justify-end gap-2">
        {muted && (
          <Button type="button" size="sm" variant="outline" onClick={onLift}>
            {t('npcs.moderation.kinds.unquiet')}
          </Button>
        )}
        <Button type="submit" size="sm" disabled={!form.formState.isValid}>
          {t('npcs.moderation.kinds.quiet')}
        </Button>
      </div>
    </form>
  );
}

function MoveCard({
  inGame,
  onMove,
  onStop,
}: {
  inGame: boolean;
  onMove: (body: ReturnType<typeof moveBody>) => Promise<boolean>;
  onStop: () => void;
}) {
  const { t } = useTranslation();
  const message = useMessage();
  const form = useForm<MoveForm>({
    resolver: zodResolver(MoveFormSchema),
    defaultValues: MOVE_DEFAULTS,
    mode: 'onChange',
  });
  const kind = useWatch({ control: form.control, name: 'kind' });
  const errors = form.formState.errors;
  const submit = form.handleSubmit(async (valid) => {
    if (await onMove(moveBody(valid))) form.reset(MOVE_DEFAULTS);
  });
  const axis = (a: 'x' | 'y' | 'z') => (
    <LabelledField
      key={a}
      id={`move-${a}`}
      label={a}
      error={message(errors[a]?.message)}
      className="w-24"
    >
      <Input
        id={`move-${a}`}
        type="number"
        step="any"
        aria-describedby={`move-${a}-message`}
        {...form.register(a, { valueAsNumber: true })}
      />
    </LabelledField>
  );
  return (
    <form
      onSubmit={(e) => void submit(e)}
      aria-label={t('npcs.moderation.move')}
      className="flex flex-col gap-3 rounded-lg border p-3"
    >
      <h3 className="text-sm font-semibold">{t('npcs.moderation.move')}</h3>
      {!inGame && <p className="text-xs text-fg-3">{t('npcs.moderation.notInGame')}</p>}
      <div className="flex flex-wrap items-end gap-3">
        <LabelledField id="move-kind" label={t('npcs.moderation.destination')}>
          <Controller
            control={form.control}
            name="kind"
            render={({ field }) => (
              <OptionSelect<MoveForm['kind']>
                size="default"
                label={t('npcs.moderation.destination')}
                value={field.value}
                options={(['go_home', 'go_to_place', 'go_to_position'] as const).map((k) => ({
                  value: k,
                  label: t(`npcs.moderation.moves.${k}`),
                }))}
                onChange={(v) => {
                  field.onChange(v);
                  void form.trigger();
                }}
                className="w-48"
              />
            )}
          />
        </LabelledField>
        {kind === 'go_to_place' && (
          <LabelledField
            id="move-place"
            label={t('npcs.moderation.placeId')}
            hint={t('npcs.moderation.placeHint')}
            error={message(errors.placeId?.message)}
            className="w-48"
          >
            <Input
              id="move-place"
              aria-describedby="move-place-message"
              {...form.register('placeId')}
            />
          </LabelledField>
        )}
        {kind === 'go_to_position' && (
          <>
            {axis('x')}
            {axis('y')}
            {axis('z')}
            <LabelledField
              id="move-frame"
              label={t('npcs.moderation.frame')}
              className="min-w-48 flex-1"
            >
              <Input id="move-frame" className="font-mono text-xs" {...form.register('frame')} />
            </LabelledField>
          </>
        )}
        <LabelledField
          id="move-hold"
          label={t('npcs.moderation.holdS')}
          error={message(errors.holdS?.message)}
          className="w-32"
        >
          <Input
            id="move-hold"
            type="number"
            min={0}
            aria-describedby="move-hold-message"
            {...form.register('holdS', { valueAsNumber: true })}
          />
        </LabelledField>
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" size="sm" variant="outline" disabled={!inGame} onClick={onStop}>
          {t('npcs.moderation.kinds.stop')}
        </Button>
        {/* Checked on submit: a destination home needs nothing typed. */}
        <Button type="submit" size="sm" disabled={!inGame}>
          {t('npcs.moderation.kinds.move')}
        </Button>
      </div>
    </form>
  );
}

function SanctionCard({
  quarantined,
  banned,
  onSanction,
  onLift,
}: {
  quarantined: boolean;
  banned: boolean;
  onSanction: (form: SanctionForm) => Promise<boolean>;
  onLift: (kind: 'unquarantine' | 'unban') => void;
}) {
  const { t } = useTranslation();
  const message = useMessage();
  const defaults: SanctionForm = { kind: 'kick', reason: '' };
  const form = useForm<SanctionForm>({
    resolver: zodResolver(SanctionFormSchema),
    defaultValues: defaults,
    mode: 'onChange',
  });
  const errors = form.formState.errors;
  const submit = form.handleSubmit(async (valid) => {
    if (await onSanction(valid)) form.reset(defaults);
  });
  return (
    <form
      onSubmit={(e) => void submit(e)}
      aria-label={t('npcs.moderation.sanctions')}
      className="flex flex-col gap-3 rounded-lg border p-3"
    >
      <h3 className="text-sm font-semibold">{t('npcs.moderation.sanctions')}</h3>
      <div className="flex flex-wrap items-end gap-3">
        <LabelledField id="sanction-kind" label={t('npcs.moderation.sanction')}>
          <Controller
            control={form.control}
            name="kind"
            render={({ field }) => (
              <OptionSelect<SanctionForm['kind']>
                size="default"
                label={t('npcs.moderation.sanction')}
                value={field.value}
                options={(['kick', 'quarantine', 'ban'] as const).map((k) => ({
                  value: k,
                  label: t(`npcs.moderation.kinds.${k}`),
                }))}
                onChange={field.onChange}
                className="w-44"
              />
            )}
          />
        </LabelledField>
        <LabelledField
          id="sanction-reason"
          label={t('npcs.moderation.reason')}
          error={message(errors.reason?.message)}
          className="min-w-48 flex-1"
        >
          <Input
            id="sanction-reason"
            aria-describedby="sanction-reason-message"
            {...form.register('reason')}
          />
        </LabelledField>
      </div>
      <p className="text-xs text-fg-3">{t('npcs.moderation.sanctionHint')}</p>
      <div className="flex flex-wrap justify-end gap-2">
        {quarantined && (
          <Button type="button" size="sm" variant="outline" onClick={() => onLift('unquarantine')}>
            {t('npcs.moderation.kinds.unquarantine')}
          </Button>
        )}
        {banned && (
          <Button type="button" size="sm" variant="outline" onClick={() => onLift('unban')}>
            {t('npcs.moderation.kinds.unban')}
          </Button>
        )}
        <Button type="submit" size="sm" variant="destructive" disabled={!form.formState.isValid}>
          {t('npcs.moderation.apply')}
        </Button>
      </div>
    </form>
  );
}

function DialogueCard({
  inGame,
  onSend,
}: {
  inGame: boolean;
  onSend: (body: ReturnType<typeof dialogueBody>) => Promise<boolean>;
}) {
  const { t } = useTranslation();
  const message = useMessage();
  const form = useForm<DialogueForm>({
    resolver: zodResolver(DialogueFormSchema),
    defaultValues: DIALOGUE_DEFAULTS,
    mode: 'onChange',
  });
  const errors = form.formState.errors;
  const submit = form.handleSubmit(async (valid) => {
    if (await onSend(dialogueBody(valid))) form.reset(DIALOGUE_DEFAULTS);
  });
  return (
    <form
      onSubmit={(e) => void submit(e)}
      aria-label={t('npcs.moderation.dialogue')}
      className="flex flex-col gap-3 rounded-lg border p-3"
    >
      <h3 className="text-sm font-semibold">{t('npcs.moderation.dialogue')}</h3>
      <LabelledField
        id="dialogue-yaml"
        label={t('npcs.moderation.yaml')}
        hint={t('npcs.moderation.yamlHint')}
        error={message(errors.yaml?.message)}
      >
        <Textarea
          id="dialogue-yaml"
          rows={5}
          spellCheck={false}
          className="font-mono text-xs"
          aria-describedby="dialogue-yaml-message"
          {...form.register('yaml')}
        />
      </LabelledField>
      <div className="flex flex-wrap items-end gap-3">
        <LabelledField
          id="dialogue-open"
          label={t('npcs.moderation.open')}
          error={message(errors.open?.message)}
          className="w-44"
        >
          <Input
            id="dialogue-open"
            aria-describedby="dialogue-open-message"
            {...form.register('open')}
          />
        </LabelledField>
        <LabelledField
          id="dialogue-player"
          label={t('npcs.moderation.player')}
          error={message(errors.player?.message)}
          className="min-w-64 flex-1"
        >
          <Input
            id="dialogue-player"
            className="font-mono text-xs"
            aria-describedby="dialogue-player-message"
            {...form.register('player')}
          />
        </LabelledField>
      </div>
      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={!inGame || !form.formState.isValid}>
          {t('npcs.moderation.kinds.dialogue')}
        </Button>
      </div>
    </form>
  );
}
