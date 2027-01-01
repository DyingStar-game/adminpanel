import { useQuery } from '@tanstack/react-query';
import { DiagnosticsSchema } from '@dyingstar-admin/schemas';
import { Switch } from '@/components/ui/switch';
import { apiGet } from '@/lib/api';
import { useGameMap } from '~/hooks/useGameMap';
import { useNebulaText } from '~/i18n';
import { useView } from '~/stores/view';

/** Each service: does it answer, and is its version the one the panel expects. */
export function Services() {
  const { n } = useNebulaText();
  const { data, isError } = useQuery({
    queryKey: ['diagnostics'],
    queryFn: () => apiGet('/api/diagnostics', DiagnosticsSchema),
    retry: false,
  });
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-sm font-medium">{n('diagnostics.services')}</h3>
      {!data && (
        <p className="text-sm text-fg-2">
          {n(isError ? 'diagnostics.unknown' : 'diagnostics.asking')}
        </p>
      )}
      <ul className="flex flex-col gap-1 text-xs">
        {data?.services.map(({ name, state, missing }) => (
          <li key={name}>
            <span className="font-medium">{name}</span>
            {' : '}
            {state === 'ok' && missing.length > 0 ? (
              <details className="inline">
                <summary className="inline cursor-pointer text-amber-400">
                  {n('diagnostics.behind', { count: missing.length })}
                </summary>
                <span className="block wrap-anywhere text-fg-2">{missing.join(', ')}</span>
              </details>
            ) : (
              <span className={state === 'unreachable' ? 'text-destructive' : 'text-fg-2'}>
                {n(`diagnostics.states.${state}`)}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The game servers heard of, and whether their zones are drawn on the map. */
export function GameServers() {
  const { n } = useNebulaText();
  const map = useGameMap();
  const shown = useView((s) => s.splitShown);
  const show = useView((s) => s.showSplit);
  if (!map) return null;
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-sm font-medium">{n('diagnostics.servers')}</h3>
      {map.servers.length === 0 ? (
        <p className="text-sm text-amber-400">{n('diagnostics.noServer')}</p>
      ) : (
        <>
          <ul className="text-xs text-fg-2">
            {map.servers.map((server) => (
              <li key={server.name}>
                {n('diagnostics.server', {
                  name: server.name,
                  players: server.players,
                  zones: server.zones.length,
                })}
              </li>
            ))}
          </ul>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={shown} onCheckedChange={show} />
            {n('diagnostics.split')}
          </label>
        </>
      )}
    </section>
  );
}
