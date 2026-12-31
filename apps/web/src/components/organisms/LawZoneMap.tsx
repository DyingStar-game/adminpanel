import { useEffect } from 'react';
import type { LawZone } from '@dyingstar-admin/contracts/law';
import { Circle, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { useTranslation } from 'react-i18next';
import { MetricMap } from '@/components/molecules/MetricMap';
import { useLawText } from '@/hooks/useLawText';

/** A circle on the ground of a village, in metres from its middle. */
export interface ZoneShape {
  eastM: number;
  northM: number;
  radiusM: number;
}

interface LawZoneMapProps {
  /** The radius of the village: its laws end there. */
  radiusM: number;
  zones: LawZone[];
  /** The zone being drawn or moved. */
  draft: ZoneShape | null;
  onPlace: (at: { eastM: number; northM: number }) => void;
}

/** The map answers a click, and shows the whole village, whatever the size it is given. */
function Ground({ radiusM, onPlace }: Pick<LawZoneMapProps, 'radiusM' | 'onPlace'>) {
  const map = useMap();
  useMapEvents({
    click: ({ latlng }) =>
      onPlace({ eastM: Math.round(latlng.lng), northM: Math.round(latlng.lat) }),
  });
  useEffect(() => {
    const fit = () => {
      map.invalidateSize();
      map.fitBounds(
        [
          [-radiusM, -radiusM],
          [radiusM, radiusM],
        ],
        { animate: false },
      );
    };
    fit();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(fit);
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map, radiusM]);
  return null;
}

/** A village seen from above, north up: its bounds, the zones of the laws, and the one drawn. */
export function LawZoneMap({ radiusM, zones, draft, onPlace }: LawZoneMapProps) {
  const { t } = useTranslation();
  const text = useLawText();
  return (
    <MetricMap gridCaption={(step, major) => t('map.grid', { step, major })}>
      <Ground radiusM={radiusM} onPlace={onPlace} />
      <Circle
        center={[0, 0]}
        radius={radiusM}
        interactive={false}
        pathOptions={{ color: 'var(--color-fg-3)', weight: 1, dashArray: '6 6', fillOpacity: 0.03 }}
      />
      {zones.map((zone) => (
        <Circle
          key={zone.id}
          center={[zone.northM, zone.eastM]}
          radius={zone.radiusM}
          interactive={false}
          pathOptions={{
            color: zone.drawn ? 'var(--ds-acc)' : 'var(--color-fg-2)',
            weight: 1.5,
            fillOpacity: 0.12,
          }}
        >
          <Tooltip permanent direction="center" className="law-zone-name">
            {text.zoneName(zone)}
          </Tooltip>
        </Circle>
      ))}
      {draft && (
        <Circle
          center={[draft.northM, draft.eastM]}
          radius={draft.radiusM}
          interactive={false}
          pathOptions={{ color: 'var(--color-primary)', weight: 2.5, fillOpacity: 0.25 }}
        />
      )}
    </MetricMap>
  );
}
