import { latLonOf } from '@dyingstar-admin/schemas';
import { useCan } from '@/hooks/useCan';
import { useCallOffWall, useWeather } from '~/hooks/useWeather';
import { useNebulaText } from '~/i18n';
import type { Body } from '~/lib/bodies';
import type { Mark } from '~/lib/marks';
import { airAt, skyOf, wallReaches, windFrom } from '~/lib/weather';
import { ConfirmButton } from '../ConfirmButton';

const KMH = 3.6;

/** The weather over a village; a wall of dust that comes to it is called off here. */
export function VillageWeather({ mark, body }: { mark: Mark; body: Body }) {
  const { n, locale } = useNebulaText();
  const can = useCan();
  const { data: weather } = useWeather(body.id);
  const callOff = useCallOffWall(body.id);
  if (!weather?.grid) return null;
  const { lat, lon } = latLonOf(mark.at);
  const air = airAt(weather.grid, lat, lon);
  const whole = (value: number) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value);
  // As of the last reading: it is read again every half a minute.
  const coming = weather.walls
    .flatMap((wall) => {
      const inSeconds = wallReaches(wall, wall.origin, mark.at, body.radius, weather.at);
      return inSeconds === null ? [] : [{ wall, inSeconds }];
    })
    .sort((a, b) => a.inSeconds - b.inSeconds)[0];
  const minutes = coming ? Math.ceil(coming.inSeconds / 60) : 0;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">{n('weather.title')}</h3>
      <p className="text-sm text-fg-2">
        {n('weather.now', {
          degrees: whole(air.temperature),
          speed: whole(Math.hypot(air.windEast, air.windNorth) * KMH),
          from: n(`weather.from.${windFrom(air)}`),
          sky: n(`weather.sky.${skyOf(air)}`),
        })}
      </p>
      {coming && (
        <p role="status" className="text-sm text-amber-400">
          {minutes > 0 ? n('weather.coming', { count: minutes }) : n('weather.here')}
        </p>
      )}
      {callOff.isError && (
        <p role="alert" className="text-sm text-destructive">
          {n('weather.failed')}
        </p>
      )}
      {coming && can('weather.dustWall') && (
        <ConfirmButton
          label={n('weather.callOff')}
          effect={n('weather.callOffEffect')}
          confirm={n('weather.callOffConfirm')}
          cancel={n('weather.cancel')}
          pending={callOff.isPending}
          onConfirm={() => callOff.mutate(coming.wall.id)}
        />
      )}
    </section>
  );
}
