import { useTranslation } from 'react-i18next';
import { usePlayerRecord } from '@/hooks/useModeration';
import { activeSanctions } from '@/lib/sanctions';
import { useNebulaText } from '~/i18n';
import { ago } from '~/lib/words';

const ROWS = 3;

/** What a moderator wants to know before deciding: reputation, upheld reports, sanctions. */
export function PlayerPast({ playerId }: { playerId: string }) {
  const { n, locale } = useNebulaText();
  const { t } = useTranslation();
  const { data, isError } = usePlayerRecord(playerId);
  if (isError) return <p className="text-sm text-fg-2">{n('desk.noPast')}</p>;
  if (!data) return null;
  const { reputation, sanctions, reports } = data;
  const now = new Set(activeSanctions(sanctions).map((s) => s.id));
  const figures = [
    { value: reputation, label: t('moderation.player.reputation') },
    { value: reports.filter((r) => r.status === 'resolved').length, label: n('desk.upheld') },
    { value: sanctions.length, label: n('tools.sanctions') },
  ];
  return (
    <section aria-label={n('desk.past')} className="flex flex-col gap-2">
      <dl className="flex gap-6">
        {figures.map(({ value, label }) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-xs text-fg-2">{label}</dt>
            <dd className="text-xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <ul className="flex flex-col gap-0.5 text-xs text-fg-2">
        {[...sanctions]
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .slice(0, ROWS)
          .map((s) => (
            <li key={s.id} className="truncate" title={s.reason}>
              {t(`moderation.sanctionType.${s.type}`)} · {ago(s.createdAt, locale)}
              {now.has(s.id) && ` · ${n('desk.inForce')}`} · {s.reason}
            </li>
          ))}
      </ul>
    </section>
  );
}
