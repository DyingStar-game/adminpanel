import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';
import { useNebulaText } from '~/i18n';
import type { PoliticalLevel } from '~/lib/powers';
import { useView } from '~/stores/view';

/** Which political level is painted: the one that suits the zoom, or one of those that exist. */
export function LevelPicker({ levels }: { levels: readonly PoliticalLevel[] }) {
  const { t } = useTranslation();
  const { n } = useNebulaText();
  const { level, setLevel } = useView();
  if (levels.length < 2) return null;
  return (
    <div role="group" aria-label={n('territory.level')} className="flex flex-wrap gap-1">
      {[null, ...levels].map((l) => (
        <button
          key={l ?? 'zoom'}
          type="button"
          aria-pressed={level === l}
          onClick={() => setLevel(l)}
          className={cn(
            'rounded-md px-2 py-1 text-xs',
            level === l ? 'bg-link-bg text-link' : 'text-fg-2 hover:bg-white/5',
          )}
        >
          {l ? t(`moderation.player.political.${l}`) : n('territory.byZoom')}
        </button>
      ))}
    </div>
  );
}
