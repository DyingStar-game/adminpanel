import { useTranslation } from 'react-i18next';
import type { Law } from '@dyingstar-admin/contracts/law';
import { Badge } from '@/components/ui/badge';
import { lawState } from '@/lib/laws';

const VARIANTS = {
  inForce: 'default',
  trial: 'secondary',
  announced: 'secondary',
  ended: 'outline',
  repealed: 'outline',
} as const;

interface LawStateBadgeProps {
  law: Pick<Law, 'startsAt' | 'endsAt' | 'enforced' | 'repealedBy'>;
}

/** Whether a law is in force, on trial, announced, or over. */
export function LawStateBadge({ law }: LawStateBadgeProps) {
  const { t } = useTranslation();
  const state = lawState(law);
  return <Badge variant={VARIANTS[state]}>{t(`laws.state.${state}`)}</Badge>;
}
