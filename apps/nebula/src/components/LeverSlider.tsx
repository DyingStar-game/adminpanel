import { useId } from 'react';
import { Undo2Icon } from 'lucide-react';
import { useNebulaText } from '~/i18n';

interface LeverSliderProps {
  label: string;
  value: number;
  /** What it is worth today: marked, and one click away. */
  today: number;
  max: number;
  step: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
}

/** A value to try, and the way back to today's. */
export function LeverSlider({
  label,
  value,
  today,
  max,
  step,
  format,
  onChange,
}: LeverSliderProps) {
  const { n } = useNebulaText();
  const id = useId();
  const moved = value !== today;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <label htmlFor={id} className="truncate text-fg-2" title={label}>
          {label}
        </label>
        <span className="flex shrink-0 items-baseline gap-2">
          {moved && (
            <button
              type="button"
              aria-label={n('forecast.back', { value: format(today) })}
              title={n('forecast.back', { value: format(today) })}
              className="self-center text-fg-3 hover:text-link"
              onClick={() => onChange(today)}
            >
              <Undo2Icon aria-hidden className="size-3.5" />
            </button>
          )}
          <output htmlFor={id} className={moved ? 'font-medium text-link' : 'font-medium'}>
            {format(value)}
          </output>
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={Math.max(max, today)}
        step={step}
        value={value}
        aria-valuetext={format(value)}
        className="h-4 w-full cursor-pointer accent-link"
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}
