import { useReportCases } from '~/hooks/useDesk';
import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import { useView } from '~/stores/view';
import { CaseFile } from './CaseFile';
import { HandledSheet } from './HandledSheet';

/** Everything held against someone, then the next one once it is handled. */
export function CaseSheet({ id, world }: { id: string; world: World }) {
  const { n } = useNebulaText();
  const select = useView((s) => s.select);
  const { data } = useReportCases();
  if (!data) return null;
  const of = data.cases.find((c) => c.id === id);
  if (of) return <CaseFile key={id} of={of} world={world} />;
  const next = data.cases[0];
  return (
    <HandledSheet
      kind={n('tools.reports')}
      next={
        next
          ? {
              name: next.name ?? next.id.slice(0, 8),
              open: () => select({ kind: 'report', id: next.id }),
            }
          : null
      }
    />
  );
}
