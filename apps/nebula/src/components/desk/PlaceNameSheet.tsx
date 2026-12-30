import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PlaceNameDecisionDialog } from '@/components/organisms/PlaceNameDecisionDialog';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { isoOfUnix, planetLabel, type PlaceNameDecision } from '@/lib/discoveries';
import { useOpenName, usePendingNames } from '~/hooks/useDesk';
import { useNebulaText } from '~/i18n';
import type { Body } from '~/lib/bodies';
import { ago } from '~/lib/words';
import { Sheet } from '../sheets/Sheet';
import { HandledSheet } from './HandledSheet';

/** A name a player proposed, judged with its place under the eyes. */
export function PlaceNameSheet({ id, bodies }: { id: string; bodies: readonly Body[] }) {
  const { n, locale } = useNebulaText();
  const { t } = useTranslation();
  const can = useCan();
  const open = useOpenName(bodies);
  const [deciding, setDeciding] = useState<PlaceNameDecision | null>(null);
  const { data } = usePendingNames();
  if (!data) return null;
  const row = data.discoveries.find((d) => d.uuid === id);
  if (!row) {
    const next = data.discoveries[0];
    return (
      <HandledSheet
        kind={n('tools.placeNames')}
        next={next ? { name: next.object_data.proposed_name, open: () => open(next) } : null}
      />
    );
  }
  const d = row.object_data;
  const since = isoOfUnix(d.proposed_at);
  // Deciding writes the game's save and tells the player.
  const decides = can('persistence.write') && can('social.notify');
  return (
    <>
      <Sheet
        kind={t(`exploration.names.kinds.${d.place_kind}` as never, { defaultValue: d.place_kind })}
        title={d.proposed_name}
        sentence={n('desk.proposed', { player: d.discoverer_name || d.discoverer_id.slice(0, 8) })}
        footer={[planetLabel(d.planet_name), since && ago(since, locale)]
          .filter(Boolean)
          .join(' · ')}
        actions={
          decides && (
            <>
              <Button size="sm" onClick={() => setDeciding('approve')}>
                {n('desk.approve')}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setDeciding('refuse')}>
                {n('desk.refuse')}
              </Button>
            </>
          )
        }
      />
      {deciding && (
        <PlaceNameDecisionDialog
          key={`${id}:${deciding}`}
          discovery={row}
          decision={deciding}
          onClose={() => setDeciding(null)}
        />
      )}
    </>
  );
}
