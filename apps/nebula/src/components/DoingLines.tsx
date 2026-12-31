import { normalize } from '@dyingstar-admin/schemas';
import type { Doing } from '@dyingstar-admin/contracts/universesimulator';
import { usePlayerNames } from '@/hooks/useModeration';
import { formatAmount } from '@/lib/economy';
import { formatQuantity } from '@/lib/simulation';
import { useResources } from '~/hooks/useResources';
import { useNebulaText } from '~/i18n';
import { ago, typeText } from '~/lib/words';
import { useView } from '~/stores/view';

interface DoingLinesProps {
  doings: readonly Doing[];
  currency: string;
  /** Names of the villages; without them, all of it is of one and it is not said. */
  villages?: ReadonlyMap<string, string>;
  /** Of one player, whose name is already read. */
  ofOne?: boolean;
}

/** Metres a pixel covers when brought to something broken: the street around it. */
const CLOSE = 0.3;
const LINK = 'truncate hover:text-link hover:underline';

/** What players did: who, what, where, and what of it is still waited for. */
export function DoingLines({ doings, currency, villages, ofOne = false }: DoingLinesProps) {
  const { n, locale } = useNebulaText();
  const names = usePlayerNames(!ofOne ? doings.flatMap((d) => d.playerId ?? []) : []);
  const resources = useResources(doings.some((d) => d.resourceId));
  const { goTo, flyTo } = useView.getState();
  const what = (d: Doing) => {
    if (d.objectKind) return typeText(n, d.objectKind);
    const good = resources.find((r) => r.id === d.resourceId);
    return `${formatQuantity(d.quantity ?? 0, locale)} ${good?.unit ?? ''} ${good?.label ?? ''}`;
  };
  const refused = (d: Doing) => (d.quantity ?? 0) - (d.accepted ?? d.quantity ?? 0);
  return (
    <ul className="flex flex-col gap-3">
      {doings.map((d) => {
        const { objectId, playerId, amount } = d;
        // Where it was hit: it may be gone since.
        const spot = normalize([d.x ?? 0, d.y ?? 0, d.z ?? 0]);
        return (
          <li key={`${d.kind}/${d.id}`} className="flex flex-col gap-0.5 text-sm">
            <p className="flex justify-between gap-2">
              <span className="min-w-0">
                {n(`doings.kinds.${d.kind}`)} · {what(d)}
              </span>
              <span className="shrink-0 text-xs text-fg-3">{ago(d.at, locale)}</span>
            </p>
            <p className="flex flex-wrap gap-x-1.5 text-xs text-fg-2">
              {!ofOne &&
                (playerId ? (
                  <button
                    type="button"
                    className={LINK}
                    onClick={() => goTo({ kind: 'player', id: playerId })}
                  >
                    {names.get(playerId) ?? n('kinds.player')}
                  </button>
                ) : (
                  <span>{n('doings.nobody')}</span>
                ))}
              {villages && (
                <button
                  type="button"
                  className={LINK}
                  onClick={() => goTo({ kind: 'village', id: d.villageId })}
                >
                  {villages.get(d.villageId) ?? n('kinds.village')}
                </button>
              )}
              {!!amount && (
                <span>
                  {n(d.kind === 'damage' ? 'doings.fined' : 'doings.paid', {
                    amount: formatAmount(amount, currency, locale),
                  })}
                </span>
              )}
              {refused(d) > 0 && (
                <span>{n('doings.refused', { count: formatQuantity(refused(d), locale) })}</span>
              )}
              {!d.settled && <span className="text-amber-400">{n(`doings.open.${d.kind}`)}</span>}
              {objectId && spot && !d.settled && (
                <button
                  type="button"
                  className="text-link hover:underline"
                  onClick={() => flyTo({ kind: 'object', id: objectId }, spot, CLOSE)}
                >
                  {n('doings.see')}
                </button>
              )}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
