import { useLayer } from '~/hooks/useLayer';
import { useWeather } from '~/hooks/useWeather';
import { useNebulaText } from '~/i18n';
import { SKIES } from '~/lib/weather';
import { TEMPERATURES, temperatureRange } from '~/map/drawWeather';
import { useView } from '~/stores/view';

/** Reads what the sky shows. */
export function WeatherLegend() {
  const { n, locale } = useNebulaText();
  const shown = useLayer(SKIES);
  const { data: weather, isError } = useWeather(useView((s) => s.bodyId) ?? undefined, !!shown);
  if (!shown) return null;
  if (isError) return <p>{n('weather.unavailable')}</p>;
  if (!weather) return null;
  if (!weather.grid) return <p>{n('weather.noAir')}</p>;
  if (shown === 'weather') return <p>{n('weather.hint')}</p>;
  const { low, high } = temperatureRange(weather.grid);
  const degrees = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  return (
    <div className="flex items-center gap-2">
      {degrees.format(low)} °C
      <span
        aria-hidden
        className="h-1.5 flex-1 rounded-full"
        style={{ background: `linear-gradient(90deg, ${TEMPERATURES.join(', ')})` }}
      />
      {degrees.format(high)} °C
    </div>
  );
}
