import { useTranslation } from 'react-i18next';
import type { Law, LawCondition } from '@dyingstar-admin/contracts/law';
import { FactList } from '@/components/molecules/FactList';
import { LawConditions } from '@/components/organisms/LawConditions';
import { HolderLink } from '@/components/organisms/HolderLink';
import { useLawCatalogue } from '@/hooks/useLaws';
import { useLawText } from '@/hooks/useLawText';
import { formatDateTime } from '@/lib/format';

interface LawRulesProps {
  law: Omit<Law, 'id' | 'lineId' | 'version' | 'supersededBy' | 'createdBy' | 'createdAt'>;
}

/** What a law says, in sentences: when it is an offence, who is spared, what it costs. */
export function LawRules({ law }: LawRulesProps) {
  const { t, i18n } = useTranslation();
  const text = useLawText();
  const good = useLawCatalogue().data?.acts[law.act]?.good;
  const nth = (i: number) => {
    const on = i === law.steps.length - 1 && i > 0;
    if (good) return on ? 'laws.rules.goodNthOn' : 'laws.rules.goodNth';
    return on ? 'laws.rules.nthOn' : 'laws.rules.nth';
  };
  const exemption = (e: Law['exemptions'][number]) => {
    switch (e.type) {
      case 'authorization':
        return t('laws.exemption.authorization', { code: e.code });
      case 'member':
        return t('laws.exemption.member');
      case 'standing':
        return t('laws.exemption.standing', { min: e.min, domain: text.domain(e.domain) });
      default:
        return (
          <span className="inline-flex items-center gap-1">
            {t(`laws.exemption.${e.type}`)} <HolderLink type={e.type} id={e.id} />
          </span>
        );
    }
  };
  return (
    <FactList
      facts={[
        [t('laws.columns.authority'), text.authorityName(law.authorityId)],
        [t('laws.columns.act'), text.act(law.act)],
        [t('laws.rules.subjects'), law.subjects.map((s) => t(`laws.subjects.${s}`)).join(', ')],
        [t('laws.columns.scope'), text.scope(law)],
        [
          t(good ? 'laws.rules.goodWhen' : 'laws.rules.when'),
          law.conditions.length === 0 ? (
            t('laws.rules.always')
          ) : (
            <LawConditions act={law.act} conditions={law.conditions as LawCondition[]} />
          ),
        ],
        [
          t('laws.rules.spared'),
          law.exemptions.length === 0 ? (
            t('laws.rules.nobody')
          ) : (
            <ul>
              {law.exemptions.map((e, i) => (
                <li key={i}>{exemption(e)}</li>
              ))}
            </ul>
          ),
        ],
        [
          t(good ? 'laws.rules.earns' : 'laws.rules.costs'),
          <ol key="steps">
            {law.steps.map((step, i) => (
              <li key={i}>
                <span className="text-fg-3">{t(nth(i), { n: i + 1 })}</span>{' '}
                {step.map((s) => text.sanction(law.act, s)).join(' + ')}
              </li>
            ))}
          </ol>,
        ],
        [
          t('laws.rules.grace'),
          law.graceMinutes > 0
            ? t('laws.rules.minutes', { count: law.graceMinutes })
            : t('laws.rules.noGrace'),
        ],
        [t('laws.rules.memory'), t('laws.rules.days', { count: law.memoryDays })],
        [
          t('laws.rules.detections'),
          law.detections.map((d) => t(`laws.detections.${d}`)).join(', '),
        ],
        [t('laws.rules.starts'), formatDateTime(law.startsAt, i18n.language)],
        [
          t('laws.rules.ends'),
          law.endsAt ? formatDateTime(law.endsAt, i18n.language) : t('laws.rules.untilRepealed'),
        ],
      ]}
    />
  );
}
