import { useTranslation } from 'react-i18next';
import type { Offence } from '@dyingstar-admin/contracts/law';
import { useLawCatalogue } from './useLaws';
import { useLawText } from './useLawText';

/** What `law` pardons: an offence that has cost, or will cost, something. */
const PARDONABLE: readonly Offence['status'][] = ['open', 'settled'];

/** Measures that say nothing happened there: in no zone, no storm alarm. */
const NOTHING_SEEN = ['', 'none', 'off'];

/** An offence in the viewer's language: what it cost, what was measured, and if it can be pardoned. */
export function useOffenceText() {
  const { t } = useTranslation();
  const text = useLawText();
  const catalogue = useLawCatalogue().data;
  const cost = (o: Offence) => {
    const parts = [
      ...(o.fineDue > 0
        ? [
            t(o.fineDebited === null ? 'laws.offences.due' : 'laws.offences.debited', {
              due: text.number(o.fineDue),
              debited: text.number(o.fineDebited ?? 0),
            }),
          ]
        : []),
      ...(o.rewardDue > 0
        ? [
            t(o.rewardPaid === 0 ? 'laws.offences.rewardUnpaid' : 'laws.sanction.reward', {
              amount: text.number(o.rewardDue),
            }),
          ]
        : []),
      ...Object.entries(o.standingLost ?? {}).map(([domain, points]) =>
        t('laws.sanction.standing', { count: points, domain: text.domain(domain) }),
      ),
    ];
    return parts.join(' + ') || t('laws.offences.nothing');
  };
  const measured = (o: Offence) =>
    Object.entries(o.measures)
      .filter(([, value]) => !NOTHING_SEEN.includes([value].flat().join()))
      .map(
        ([name, value]) =>
          `${text.attribute(o.act, name).replace(/ \(.*\)$/, '')}: ${text.seen(o.act, name, value)}`,
      )
      .join(' · ');
  /** A good deed is no offence: there is nothing to pardon. */
  const pardonable = (o: Offence) => PARDONABLE.includes(o.status) && !catalogue?.acts[o.act]?.good;
  return { cost, measured, pardonable };
}
