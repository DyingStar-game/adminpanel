import type { Offence } from '@dyingstar-admin/contracts/law';
import { useTranslation } from 'react-i18next';
import { useCan } from '@/hooks/useCan';
import { usePardonOffence } from '@/hooks/useLaws';
import { useLawText } from '@/hooks/useLawText';
import { usePlayerNames } from '@/hooks/useModeration';
import { useOffenceText } from '@/hooks/useOffenceText';
import { useAccess } from '~/hooks/useAccess';
import { useNebulaText } from '~/i18n';
import { ago } from '~/lib/words';
import { useView } from '~/stores/view';
import { ConfirmButton } from './ConfirmButton';

interface OffenceLinesProps {
  offences: readonly Offence[];
  /** Says which law was broken, where they are not all of one. */
  laws?: boolean;
}

/** Offences: who, where, what was seen and what it cost; a lead may pardon. */
export function OffenceLines({ offences, laws = false }: OffenceLinesProps) {
  const { t } = useTranslation();
  const { n, locale } = useNebulaText();
  const text = useLawText();
  const { cost, measured, pardonable } = useOffenceText();
  const named = useAccess()({ service: 'social', permission: 'social.moderate' });
  const names = usePlayerNames(named ? offences.map((o) => o.playerId) : []);
  const lead = useCan()('law.enforce');
  const pardon = usePardonOffence();
  const { goTo, select } = useView.getState();
  const link = 'truncate text-link hover:underline';
  return (
    <>
      <ul className="flex flex-col gap-3">
        {offences.map((o) => (
          <li key={o.id} className="flex flex-col gap-1 text-sm">
            <p className="flex justify-between gap-2">
              <button
                type="button"
                className={link}
                onClick={() => goTo({ kind: 'player', id: o.playerId })}
              >
                {names.get(o.playerId) ?? n('kinds.player')}
              </button>
              <span className="shrink-0 text-xs text-fg-3">{ago(o.occurredAt, locale)}</span>
            </p>
            {laws && (
              <button
                type="button"
                className={`${link} self-start text-xs`}
                onClick={() => select({ kind: 'law', id: o.lawId })}
              >
                {text.local(o.lawTitle)}
              </button>
            )}
            <p className="text-xs text-fg-2">
              <button
                type="button"
                className="hover:text-link hover:underline"
                onClick={() => goTo({ kind: 'village', id: o.placeId })}
              >
                {o.placeName}
              </button>
              {` · ${t(`laws.offences.statuses.${o.status}`)} · ${cost(o)}`}
            </p>
            {measured(o) && <p className="text-xs text-fg-3">{measured(o)}</p>}
            {lead && pardonable(o) && (
              <ConfirmButton
                label={t('laws.offences.pardon')}
                effect={t('laws.offences.pardonText', { cost: cost(o) })}
                confirm={t('laws.offences.pardon')}
                cancel={n('desk.back')}
                pending={pardon.isPending}
                onConfirm={() => pardon.mutate(o.id)}
              />
            )}
          </li>
        ))}
      </ul>
      {pardon.isError && (
        <p role="alert" className="text-sm text-destructive">
          {n('desk.failed')}
        </p>
      )}
    </>
  );
}
