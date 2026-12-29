import { useLayer } from '~/hooks/useLayer';
import { useNebulaText } from '~/i18n';
import { HEATS } from '~/lib/heat';
import { RAMPS } from '~/map/drawHeat';

/** Reads the colours of the heat on the map. */
export function HeatLegend() {
  const { n } = useNebulaText();
  const heat = useLayer(HEATS);
  if (!heat) return null;
  return (
    <div className="flex flex-col gap-1">
      <p>{n(`heat.hint.${heat}`)}</p>
      <div className="flex items-center gap-2">
        {n('heat.little')}
        <span
          aria-hidden
          className="h-1.5 flex-1 rounded-full"
          style={{ background: `linear-gradient(90deg, ${RAMPS[heat].join(', ')})` }}
        />
        {n('heat.much')}
      </div>
    </div>
  );
}
