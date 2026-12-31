import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

/** Where the list of what is looked at stands. */
export const LIST_PLACE =
  'top-20 bottom-24 left-5 flex h-fit max-h-[calc(100dvh-11rem)] w-80 flex-col gap-3 p-4';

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
