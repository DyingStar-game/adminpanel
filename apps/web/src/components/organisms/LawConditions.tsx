import { useTranslation } from 'react-i18next';
import type { LawCondition } from '@dyingstar-admin/contracts/law';
import { useLawText } from '@/hooks/useLawText';

interface LawConditionsProps {
  act: string;
  conditions: LawCondition[];
}

/** The conditions of a law in sentences, a group as a list under what it asks. */
export function LawConditions({ act, conditions }: LawConditionsProps) {
  const { t } = useTranslation();
  const text = useLawText();
  return (
    <ul>
      {conditions.map((c, i) => (
        <li key={i}>
          {'of' in c ? (
            <>
              <span className="text-fg-3">{t(`laws.groups.${c.op}`)}</span>
              <div className="border-l pl-3">
                <LawConditions act={act} conditions={c.of} />
              </div>
            </>
          ) : (
            text.condition(act, c)
          )}
        </li>
      ))}
    </ul>
  );
}
