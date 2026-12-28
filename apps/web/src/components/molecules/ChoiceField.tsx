import { useState } from 'react';
import { XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface ChoiceFieldProps {
  id: string;
  label: string;
  value: string[];
  /** What can be chosen. */
  options: { value: string; label: string }[];
  onChange: (value: string[]) => void;
  /** Another value than the options may be typed (Enter adds it). */
  free?: boolean;
  /** Shown in the search box, there when there is a lot to choose from or a value may be typed. */
  placeholder?: string;
  invalid?: boolean;
}

/** Beyond this, the options are searched rather than all shown. */
const SHOWN = 12;

/** Several values picked among options, as buttons kept pressed; a free value can be typed. */
export function ChoiceField({
  id,
  label,
  value,
  options,
  onChange,
  free = false,
  placeholder,
  invalid,
}: ChoiceFieldProps) {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const searched = free || options.length > SHOWN;
  const labelOf = (v: string) => options.find((o) => o.value === v)?.label ?? v;
  const offered = options
    .filter((o) => !value.includes(o.value) && o.label.toLowerCase().includes(needle))
    .slice(0, SHOWN);
  const add = (v: string) => {
    if (v && !value.includes(v)) onChange([...value, v]);
    setQuery('');
  };

  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1.5">
      {searched && (
        <Input
          id={id}
          aria-label={label}
          aria-invalid={invalid}
          aria-describedby={`${id}-message`}
          value={query}
          placeholder={placeholder}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return;
            // Inside a form, Enter would send it.
            event.preventDefault();
            if (free) add(query.trim());
            else if (offered[0]) add(offered[0].value);
          }}
          // A value typed and left there is meant: it is not lost.
          onBlur={() => free && add(query.trim())}
        />
      )}
      <div className="flex flex-wrap gap-1.5">
        {value.map((v) => (
          <Button
            key={v}
            type="button"
            size="xs"
            variant="secondary"
            aria-pressed
            onClick={() => onChange(value.filter((other) => other !== v))}
          >
            {labelOf(v)}
            <XIcon />
          </Button>
        ))}
        {offered.map((o) => (
          <Button
            key={o.value}
            type="button"
            size="xs"
            variant="outline"
            aria-pressed={false}
            // Before the blur of the search box, which would add what was typed to search.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => add(o.value)}
          >
            {o.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
