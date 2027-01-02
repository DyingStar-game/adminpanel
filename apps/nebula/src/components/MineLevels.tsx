import { Button } from '@/components/ui/button';
import { useNebulaText } from '~/i18n';
import { useView } from '~/stores/view';

/** Which level of the mine one stands over is shown: all of them, or one alone with its miners. */
export function MineLevels({ depths }: { depths: readonly number[] }) {
  const { n } = useNebulaText();
  const { floor, setFloor } = useView();
  const choice = (value: number | null, label: string) => (
    <Button
      key={label}
      size="sm"
      variant={floor === value ? 'default' : 'secondary'}
      aria-pressed={floor === value}
      onClick={() => setFloor(value)}
    >
      {label}
    </Button>
  );
  return (
    <div
      role="group"
      aria-label={n('mine.levels')}
      className="absolute top-1/2 right-5 z-10 flex max-h-96 -translate-y-1/2 flex-col gap-1 overflow-y-auto"
    >
      {choice(null, n('mine.all'))}
      {depths.map((depth, i) => choice(i, n('mine.level', { number: i + 1, depth })))}
    </div>
  );
}
