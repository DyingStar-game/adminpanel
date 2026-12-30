import { useNebulaText } from '~/i18n';

/** Why a list is not there: its service does not answer, or nothing waits. */
export function DeskNote({
  failed,
  empty,
  none,
}: {
  failed: boolean;
  empty: boolean;
  none: string;
}) {
  const { n } = useNebulaText();
  if (!failed && !empty) return null;
  return (
    <p role="status" className="text-sm text-fg-2">
      {failed ? n('desk.unavailable') : none}
    </p>
  );
}
