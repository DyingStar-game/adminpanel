import { Button } from '@/components/ui/button';
import { useNebulaText } from '~/i18n';

interface PeriodPickerProps {
  label: string;
  /** In days. */
  periods: readonly number[];
  value: number;
  onChange: (days: number) => void;
}

/** How many days are looked at. */
export function PeriodPicker({ label, periods, value, onChange }: PeriodPickerProps) {
  const { n } = useNebulaText();
  return (
    <div role="group" aria-label={label} className="flex gap-1">
      {periods.map((count) => (
        <Button
          key={count}
          size="sm"
          variant={count === value ? 'secondary' : 'ghost'}
          aria-pressed={count === value}
          onClick={() => onChange(count)}
        >
          {n('forecast.days', { count })}
        </Button>
      ))}
    </div>
  );
}
