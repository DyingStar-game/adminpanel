import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';

export interface DialogAction {
  label: string;
  /** The panel's dialog: it says what will change, and asks again. */
  dialog: (close: () => void) => ReactNode;
}

/** What can be done to a thing, each through a dialog. */
export function DialogActions({ actions }: { actions: readonly DialogAction[] }) {
  const [asked, setAsked] = useState<string | null>(null);
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {actions.map(({ label }) => (
          <Button key={label} size="sm" variant="outline" onClick={() => setAsked(label)}>
            {label}
          </Button>
        ))}
      </div>
      {actions.find((a) => a.label === asked)?.dialog(() => setAsked(null))}
    </>
  );
}
