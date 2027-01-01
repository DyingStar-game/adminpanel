import { useQueryClient } from '@tanstack/react-query';
import { BugIcon } from 'lucide-react';
import type { TerrainResponse } from '@dyingstar-admin/schemas';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useNebulaText } from '~/i18n';
import type { Body } from '~/lib/bodies';
import { failuresOf } from '~/lib/diagnostics';
import { GameServers, Services } from './Connections';

interface DiagnosticsProps {
  body: Body | undefined;
  /** Whether the roads of the game are known. */
  roads: boolean;
}

/** Why something is missing from the map: what the game did not publish, what failed to load. */
export function Diagnostics({ body, roads }: DiagnosticsProps) {
  const { n } = useNebulaText();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={n('diagnostics.title')}
          title={n('diagnostics.title')}
        >
          <BugIcon />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex max-h-[70dvh] w-96 flex-col gap-3 overflow-auto">
        <Report body={body} roads={roads} />
      </PopoverContent>
    </Popover>
  );
}

/** Read when opened: nothing is watched meanwhile. */
function Report({ body, roads }: DiagnosticsProps) {
  const { n } = useNebulaText();
  const client = useQueryClient();
  const terrain = client.getQueryData<TerrainResponse>(['terrain']);
  const failures = failuresOf(client.getQueryCache().getAll());
  const missing = [
    body?.model && terrain && !Object.hasOwn(terrain.bodies, body.model)
      ? n('diagnostics.noTerrain', { body: body.name })
      : null,
    body && !roads ? n('diagnostics.noRoads') : null,
  ].filter((line) => line !== null);
  return (
    <>
      <h2 className="font-medium">{n('diagnostics.title')}</h2>
      {missing.map((line) => (
        <p key={line} className="text-sm">
          {line}
        </p>
      ))}
      {failures.length === 0 ? (
        <p className="text-sm text-fg-2">{n('diagnostics.nothing')}</p>
      ) : (
        <ul className="flex flex-col gap-2 text-xs">
          {failures.map(({ what, why }) => (
            <li key={what} className="wrap-anywhere">
              <span className="block font-medium">{what}</span>
              <span className="text-destructive">{why}</span>
            </li>
          ))}
        </ul>
      )}
      <GameServers />
      <Services />
    </>
  );
}
