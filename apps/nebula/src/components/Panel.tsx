import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

/** What floats over the map: the same surface everywhere. */
export function Panel({ className, ...props }: ComponentProps<'section'>) {
  return (
    <section
      className={cn(
        'absolute z-20 rounded-xl border border-white/5 bg-surface-2/92 shadow-xl shadow-black/30 backdrop-blur-md',
        className,
      )}
      {...props}
    />
  );
}
