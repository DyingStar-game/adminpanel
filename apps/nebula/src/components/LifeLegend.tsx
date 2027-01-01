import { Switch } from '@/components/ui/switch';
import { useLayer } from '~/hooks/useLayer';
import { useNebulaText } from '~/i18n';
import { ROLES } from '~/crowd/plan';
import { HEATS } from '~/lib/heat';
import { subjectOf } from '~/lib/subjects';
import { INK } from '~/map/palette';
import { useView } from '~/stores/view';
import { COATS } from '~/village/people';
import { HeatLegend } from './HeatLegend';
import { Panel } from './Panel';
import { WeatherLegend } from './WeatherLegend';

const SIGNS = ['delivery', 'mining', 'trade', 'crowd'] as const;

const LINES = [
  ['road', 'border-solid'],
  ['noRoad', 'border-dotted'],
] as const;

/** Switches the moving dots, and says what they are: a drawing of the simulation. */
export function LifeLegend({
  running,
  roads = false,
}: {
  running: boolean;
  /** Whether the roads of the game are known. */
  roads?: boolean;
}) {
  const { n } = useNebulaText();
  const { life, setLife, subject } = useView();
  // Over heat and events the dots are put away: they would be read as part of it.
  const warm = useLayer([...HEATS, 'events']) !== null;
  const routes = subjectOf(subject).routes !== null;
  const political = subject === 'territory';
  return (
    <Panel
      title={n(running ? 'life.hint' : 'life.paused')}
      className="right-5 bottom-14 flex max-w-72 flex-col gap-1.5 px-3 py-2 text-xs text-fg-2"
    >
      <HeatLegend />
      <WeatherLegend />
      {political && <p>{n('territory.hint')}</p>}
      {!warm && (
        <label className="flex items-center justify-between gap-3">
          {n('life.label')}
          <Switch checked={life} onCheckedChange={setLife} />
        </label>
      )}
      {life && !warm && !running && <p>{n('life.paused')}</p>}
      {life && !warm && running && routes && (
        <ul className="flex flex-wrap gap-x-3 gap-y-1">
          {SIGNS.map((sign) => (
            <li key={sign} className="flex items-center gap-1.5">
              <span
                aria-hidden
                className={
                  sign === 'trade' || sign === 'crowd'
                    ? 'size-1.5 rounded-full'
                    : 'size-2 rotate-45'
                }
                style={{ background: INK[sign] }}
              />
              {n(`life.${sign}`)}
            </li>
          ))}
        </ul>
      )}
      {life && !warm && running && (
        <ul aria-label={n('roles.title')} className="flex flex-wrap gap-x-3 gap-y-1">
          {ROLES.map((role) => (
            <li key={role} className="flex items-center gap-1.5">
              <span
                aria-hidden
                className="size-2 rounded-full"
                style={{ background: `rgb(${COATS[role].map((c) => Math.round(c * 255)).join()})` }}
              />
              {n(`roles.${role}`)}
            </li>
          ))}
        </ul>
      )}
      {roads && routes && (
        <ul className="flex flex-wrap gap-x-3 gap-y-1">
          {LINES.map(([line, style]) => (
            <li key={line} className="flex items-center gap-1.5">
              <span aria-hidden className={`w-5 border-t-2 border-fg-2 ${style}`} />
              {n(`life.${line}`)}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
