import { cloneElement, type ReactElement } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/cn';

interface Control {
  className?: string;
  'aria-label'?: string;
  children?: React.ReactNode;
}

/** A link or a button of the dock, drawn as an icon whose name shows at once. */
export function DockIcon({
  icon: Icon,
  label,
  active = false,
  children,
}: {
  icon: LucideIcon;
  label: string;
  active?: boolean;
  children: ReactElement<Control>;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {cloneElement(children, {
          'aria-label': label,
          className: cn(
            'grid size-10 place-items-center rounded-lg transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
            active ? 'bg-link-bg text-link' : 'text-fg-2 hover:bg-white/8 hover:text-foreground',
          ),
          children: <Icon size={20} strokeWidth={1.6} aria-hidden />,
        })}
      </TooltipTrigger>
      <TooltipContent sideOffset={6}>{label}</TooltipContent>
    </Tooltip>
  );
}
