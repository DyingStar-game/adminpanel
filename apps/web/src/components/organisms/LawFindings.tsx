import { useTranslation } from 'react-i18next';
import { CircleXIcon, TriangleAlertIcon } from 'lucide-react';
import type { LawFinding } from '@dyingstar-admin/contracts/law';
import { useLawText } from '@/hooks/useLawText';

interface LawFindingsProps {
  findings: LawFinding[];
}

/** What does not hold together in a law (ADR 0034): what refuses it, then what somebody should look at. */
export function LawFindings({ findings }: LawFindingsProps) {
  const { t } = useTranslation();
  const text = useLawText();
  if (findings.length === 0) return <p className="text-sm text-fg-3">{t('laws.findings.none')}</p>;
  return (
    <ul aria-label={t('laws.findings.title')} className="flex flex-col gap-2 text-sm">
      {findings.map((f, i) => {
        const Icon = f.severity === 'error' ? CircleXIcon : TriangleAlertIcon;
        return (
          <li key={i} className="flex items-start gap-2">
            <Icon
              aria-label={t(`laws.findings.severity.${f.severity}`)}
              className={`mt-0.5 size-4 shrink-0 ${f.severity === 'error' ? 'text-destructive' : 'text-primary'}`}
            />
            <span>{text.finding(f)}</span>
          </li>
        );
      })}
    </ul>
  );
}
