import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { SanctionDialog } from '@/components/organisms/SanctionDialog';
import { Button } from '@/components/ui/button';
import { useAccess } from '~/hooks/useAccess';
import { useNebulaText } from '~/i18n';
import type { Mark } from '~/lib/marks';
import { Sheet } from './Sheet';

/** A player: where the game last saw them, their record, a sanction. */
export function PlayerSheet({ mark, where }: { mark: Mark; where: string }) {
  const { n } = useNebulaText();
  const social = useAccess()({ service: 'social', permission: 'social.moderate' });
  const [sanctioning, setSanctioning] = useState(false);
  const name = mark.name ?? n('kinds.player');
  return (
    <>
      <Sheet
        kind={n('kinds.player')}
        title={name}
        sentence={n('player.sentence')}
        footer={where}
        actions={
          <>
            {social && (
              <Button size="sm" asChild>
                <Link to="/players/$playerId" params={{ playerId: mark.id }}>
                  {n('player.page')}
                </Link>
              </Button>
            )}
            {social && (
              <Button size="sm" variant="outline" onClick={() => setSanctioning(true)}>
                {n('player.sanction')}
              </Button>
            )}
          </>
        }
      />
      {sanctioning && (
        <SanctionDialog
          playerId={mark.id}
          playerName={name}
          onClose={() => setSanctioning(false)}
        />
      )}
    </>
  );
}
