import { EllipsisIcon } from 'lucide-react';
import { useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/cn';
import { useNebulaText } from '~/i18n';
import type { Tool } from '~/lib/subjects';
import { useView } from '~/stores/view';
import { ToolLink } from './ToolLink';

const ROW =
  'flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm outline-none hover:bg-white/8 focus-visible:ring-2 focus-visible:ring-ring';

/** The tools one needs now and then, by name: out of the row, a click away. */
export function MoreTools({
  tools,
  bodyId,
}: {
  tools: readonly Tool[];
  bodyId: string | undefined;
}) {
  const { n } = useNebulaText();
  const { desk, openDesk } = useView();
  const [open, setOpen] = useState(false);
  const active = tools.some((t) => t.desk && t.desk === desk);
  const close = () => setOpen(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={n('subjects.more')}
        title={n('subjects.more')}
        className={cn(
          'grid size-10 place-items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring',
          active ? 'bg-link-bg text-link' : 'text-fg-2 hover:bg-white/8 hover:text-foreground',
        )}
      >
        <EllipsisIcon size={20} strokeWidth={1.6} aria-hidden />
      </PopoverTrigger>
      <PopoverContent side="top" align="end" className="flex w-60 flex-col gap-0.5 p-1.5">
        {tools.map((tool) => {
          const { icon: Icon, label, desk: over } = tool;
          const row = (
            <>
              <Icon size={18} strokeWidth={1.6} aria-hidden className="text-fg-2" />
              {n(label)}
            </>
          );
          return over ? (
            <button
              key={label}
              type="button"
              aria-pressed={desk === over}
              className={cn(ROW, desk === over && 'text-link')}
              onClick={() => {
                openDesk(desk === over ? null : over);
                close();
              }}
            >
              {row}
            </button>
          ) : (
            <ToolLink key={label} tool={tool} bodyId={bodyId} className={ROW} onClick={close}>
              {row}
            </ToolLink>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}
