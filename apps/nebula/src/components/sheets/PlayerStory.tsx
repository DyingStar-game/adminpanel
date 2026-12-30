import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { activeSanctions } from '@/lib/sanctions';
import { useNebulaText } from '~/i18n';
import { storyOf, type Episode, type PlayerRecord } from '~/lib/story';
import { ago, readable } from '~/lib/words';

const STEP = 8;

const DOTS: Record<Episode['kind'], string> = {
  sanction: 'bg-destructive',
  report: 'bg-amber-400',
  reputation: 'bg-link',
  activity: 'bg-fg-3',
};

/** A player's life in one line of time, the newest first: what they did, what was done to them. */
export function PlayerStory({ record }: { record: PlayerRecord }) {
  const { n, locale } = useNebulaText();
  const { t } = useTranslation();
  const [shown, setShown] = useState(STEP);
  const story = storyOf(record);
  const now = new Set(activeSanctions(record.sanctions).map((s) => s.id));

  const words = (episode: Episode): { what: string; why?: string | null } => {
    switch (episode.kind) {
      case 'sanction': {
        const { of } = episode;
        const type = t(`moderation.sanctionType.${of.type}`);
        return { what: now.has(of.id) ? `${type} · ${n('desk.inForce')}` : type, why: of.reason };
      }
      case 'report':
        return {
          what: n('story.reported', {
            reason: t(`moderation.reason.${episode.of.reason}`),
            status: t(`moderation.reportStatus.${episode.of.status}`),
          }),
          why: episode.of.message,
        };
      case 'reputation': {
        const { delta, balance, reason } = episode.of;
        return {
          what: n('story.reputation', { delta: `${delta > 0 ? '+' : ''}${delta}`, balance }),
          why: reason,
        };
      }
      case 'activity':
        return {
          what: episode.known
            ? t(`moderation.activity.types.${episode.known}`)
            : readable(episode.of.type),
        };
    }
  };

  if (story.length === 0) return <p className="text-sm text-fg-2">{n('story.none')}</p>;
  return (
    <>
      <ol className="flex flex-col gap-3">
        {story.slice(0, shown).map((episode) => {
          const { what, why } = words(episode);
          return (
            <li key={episode.id} className="flex gap-2.5 text-sm">
              <span
                aria-hidden
                className={cn('mt-1.5 size-2 shrink-0 rounded-full', DOTS[episode.kind])}
              />
              <span className="min-w-0 flex-1">
                <span className="block">{what}</span>
                {why && <span className="block text-fg-2">{why}</span>}
                <span className="block text-xs text-fg-3">{ago(episode.at, locale)}</span>
              </span>
            </li>
          );
        })}
      </ol>
      {story.length > shown && (
        <Button
          variant="ghost"
          size="sm"
          className="self-start"
          onClick={() => setShown(shown + 3 * STEP)}
        >
          {n('journal.older')}
        </Button>
      )}
    </>
  );
}
