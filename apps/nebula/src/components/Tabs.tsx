import { Button } from '@/components/ui/button';

interface TabsProps<T extends string> {
  label: string;
  tabs: readonly { id: T; label: string }[];
  active: T;
  onPick: (id: T) => void;
}

/** What one looks at of a thing, one at a time; nothing to choose from shows nothing. */
export function Tabs<T extends string>({ label, tabs, active, onPick }: TabsProps<T>) {
  if (tabs.length < 2) return null;
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {tabs.map((tab) => (
        <Button
          key={tab.id}
          size="sm"
          variant={tab.id === active ? 'secondary' : 'ghost'}
          aria-pressed={tab.id === active}
          onClick={() => onPick(tab.id)}
        >
          {tab.label}
        </Button>
      ))}
    </div>
  );
}
