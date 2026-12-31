import type { ReactNode } from 'react';
import { XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNebulaText } from '~/i18n';
import { useView } from '~/stores/view';
import { LIST_PLACE, Panel } from './Panel';

/** What takes the place of the subject's list: a title, a way back to the list. */
export function ListPanel({ title, children }: { title: string; children: ReactNode }) {
  const { n } = useNebulaText();
  const openDesk = useView((s) => s.openDesk);
  return (
    <Panel aria-label={title} className={LIST_PLACE}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={n('sheet.close')}
          title={n('sheet.close')}
          onClick={() => openDesk(null)}
        >
          <XIcon />
        </Button>
      </div>
      {children}
    </Panel>
  );
}
