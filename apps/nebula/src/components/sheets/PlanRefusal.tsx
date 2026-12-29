import { ApiError } from '@/lib/api';
import { useNebulaText } from '~/i18n';

/** Why something could not be planned; nothing without an error. */
export function PlanRefusal({ error }: { error: Error | null }) {
  const { n } = useNebulaText();
  if (!error) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {error instanceof ApiError && error.status === 409
        ? n('events.plan.refused')
        : n('events.plan.failed')}
    </p>
  );
}
