import { useState } from 'react';
import { Button } from '@/components/ui/button';

interface ConfirmButtonProps {
  label: string;
  /** What will happen, shown before the second click. */
  effect: string;
  confirm: string;
  cancel: string;
  pending: boolean;
  onConfirm: () => void;
}

/** An action in two clicks: its effect is read next to the button that does it. */
export function ConfirmButton({
  label,
  effect,
  confirm,
  cancel,
  pending,
  onConfirm,
}: ConfirmButtonProps) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <Button variant="outline" size="sm" disabled={pending} onClick={() => setAsking(true)}>
        {label}
      </Button>
    );
  }
  return (
    <div
      role="alert"
      className="flex w-full flex-col gap-2 rounded-lg border border-line-strong p-3"
    >
      <p className="text-sm text-fg-2">{effect}</p>
      <div className="flex gap-2">
        <Button
          size="sm"
          className="border-destructive/40 bg-destructive/15 text-destructive shadow-none hover:bg-destructive/25"
          disabled={pending}
          onClick={() => {
            setAsking(false);
            onConfirm();
          }}
        >
          {confirm}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setAsking(false)}>
          {cancel}
        </Button>
      </div>
    </div>
  );
}
