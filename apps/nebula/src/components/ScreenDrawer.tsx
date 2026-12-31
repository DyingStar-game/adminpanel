import { useEffect, useState, type ReactNode } from 'react';
import { ArrowLeftIcon, Maximize2Icon, Minimize2Icon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { useNebulaText } from '~/i18n';

/** A screen of the panel over the map, which stays in view beside it (ADR 0035). */
export function ScreenDrawer({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const { n } = useNebulaText();
  const [wide, setWide] = useState(false);
  // Escape leaves the screen, unless a dialog or a menu of it takes the key first.
  useEffect(() => {
    const leave = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"]')) return;
      onClose();
    };
    window.addEventListener('keydown', leave);
    return () => window.removeEventListener('keydown', leave);
  }, [onClose]);
  return (
    <main
      className={cn(
        'absolute top-18 right-0 bottom-0 z-30 flex flex-col rounded-tl-xl border-t border-l bg-background shadow-2xl shadow-black/50',
        wide ? 'left-0 rounded-none' : 'left-20 xl:left-90',
      )}
    >
      <div className="flex items-center justify-between border-b px-4 py-2">
        <Button variant="ghost" size="sm" onClick={onClose}>
          <ArrowLeftIcon aria-hidden />
          {n('screen.back')}
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={n(wide ? 'screen.narrow' : 'screen.wide')}
          title={n(wide ? 'screen.narrow' : 'screen.wide')}
          onClick={() => setWide(!wide)}
        >
          {wide ? <Minimize2Icon /> : <Maximize2Icon />}
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </main>
  );
}
