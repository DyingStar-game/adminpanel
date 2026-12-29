import { useNavigate } from '@tanstack/react-router';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useResources } from '~/hooks/useResources';
import { cn } from '@/lib/cn';
import { useState } from 'react';
import { useNebulaText } from '~/i18n';
import type { Attention } from '~/lib/attention';
import { useView } from '~/stores/view';

interface AttentionMenuProps {
  attention: Attention[];
  total: number;
  home: string | undefined;
}

/** "To handle": one line per kind of trouble, each leading where it is dealt with. */
export function AttentionMenu({ attention, total, home }: AttentionMenuProps) {
  const { n } = useNebulaText();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const resources = useResources(attention.some((a) => a.kind === 'shortage'));
  const { enterBody, setSubject, follow } = useView.getState();

  const urgent = attention.some((a) => a.kind === 'report' || a.state === 'failed');
  const worst = urgent ? 'bg-destructive' : total ? 'bg-amber-500' : 'bg-success';
  const text = (item: Attention) => {
    if (item.kind === 'simulation') return n(`attention.${item.state ?? 'paused'}`);
    if (item.kind === 'shortage') {
      const resource =
        resources.find((r) => r.id === item.resourceId)?.label ?? item.resourceId ?? '';
      return n('attention.shortage', { count: item.count, resource });
    }
    return n(`attention.${item.kind}`, { count: item.count });
  };
  const handle = (item: Attention) => {
    setOpen(false);
    if (item.kind === 'report')
      return void navigate({
        to: '/moderation',
        search: { tab: 'reports', status: 'open', page: 1, ended: false },
      });
    if (item.kind === 'placeName')
      return void navigate({ to: '/exploration/names', search: { status: 'pending', page: 1 } });
    if (item.kind === 'simulation')
      return void navigate({ to: '/simulation', search: { tab: 'overview' } });
    // A shortage is seen on the map: its villages in colour, the worst first in the list.
    if (home && useView.getState().bodyId !== home) enterBody(home);
    if (item.resourceId) follow(item.resourceId);
    else setSubject('economy');
    void navigate({ to: '/' });
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm whitespace-nowrap outline-none hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-ring">
        <span aria-hidden className={cn('size-2 rounded-full', worst)} />
        {n('attention.title')}
        {total > 0 && <span className="font-semibold tabular-nums">{total}</span>}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-88 p-2">
        {attention.length === 0 ? (
          <p className="p-2 text-sm text-fg-2">{n('attention.none')}</p>
        ) : (
          <ul>
            {attention.map((item) => (
              <li key={item.key}>
                <button
                  type="button"
                  onClick={() => handle(item)}
                  className="flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left text-sm hover:bg-white/5"
                >
                  <span
                    aria-hidden
                    className={cn(
                      'size-2 shrink-0 rounded-full',
                      item.kind === 'report' || item.state === 'failed'
                        ? 'bg-destructive'
                        : item.kind === 'placeName'
                          ? 'bg-fg-3'
                          : 'bg-amber-500',
                    )}
                  />
                  {text(item)}
                </button>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
