import type { ReactNode } from 'react';
import { XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { useNebulaText } from '~/i18n';
import { useView } from '~/stores/view';
import { Panel } from '../Panel';
import { AlsoHere } from './AlsoHere';

interface SheetProps {
  kind: string;
  title: string;
  /** One sentence: how it is doing. */
  sentence: ReactNode;
  /** At most three figures. */
  figures?: { value: ReactNode; label: string }[];
  /** The main action, then two others at most. */
  actions?: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  children?: ReactNode;
}

/** The thing picked: the same shape for all of them, learnt once (ADR 0035). */
export function Sheet({
  kind,
  title,
  sentence,
  figures = [],
  actions,
  footer,
  wide,
  children,
}: SheetProps) {
  const { n } = useNebulaText();
  const select = useView((s) => s.select);
  return (
    <Panel
      aria-label={title}
      className={cn(
        'top-20 right-5 flex max-h-[calc(100dvh-17rem)] flex-col gap-4 overflow-y-auto p-5',
        wide ? 'w-140' : 'w-88',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs text-fg-3">{kind}</p>
          <h2 className="truncate text-xl font-semibold" title={title}>
            {title}
          </h2>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={n('sheet.close')}
          title={n('sheet.close')}
          onClick={() => select(null)}
        >
          <XIcon />
        </Button>
      </div>
      <AlsoHere />
      <p className="text-sm text-fg-2">{sentence}</p>
      {figures.length > 0 && (
        <dl className="flex gap-6">
          {figures.map(({ value, label }) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-xs text-fg-2">{label}</dt>
              <dd className="text-xl font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      {children}
      {footer && <p className="border-t pt-3 text-xs text-fg-3">{footer}</p>}
    </Panel>
  );
}
