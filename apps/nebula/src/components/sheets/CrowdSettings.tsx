import { useState } from 'react';
import {
  CROWD_SETTINGS,
  type CrowdSetting,
  type VillageCrowd,
} from '@dyingstar-admin/contracts/universesimulator';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAccess } from '~/hooks/useAccess';
import { useSaveVillageSettings } from '~/hooks/useForecast';
import { useSetPopulation, useVillageCrowd } from '~/hooks/useVillageCrowd';
import { useNebulaText, type NebulaKey } from '~/i18n';
import { ConfirmButton } from '../ConfirmButton';
import { LeverSlider } from '../LeverSlider';

const KEYS = Object.keys(CROWD_SETTINGS) as CrowdSetting[];
const SHARES: readonly CrowdSetting[] = [
  'status_refugee_share',
  'status_worker_share',
  'status_foreman_share',
];

/** What the players see of a village's people, and what the one who manages may change of it. */
export function CrowdSettings({ villageId }: { villageId: string }) {
  const crowd = useVillageCrowd(villageId);
  return crowd ? <Form key={villageId} villageId={villageId} crowd={crowd} /> : null;
}

function Form({ villageId, crowd }: { villageId: string; crowd: VillageCrowd }) {
  const { n } = useNebulaText();
  const manage = useAccess()({ service: 'universesimulator', permission: 'simulation.manage' });
  const save = useSaveVillageSettings(villageId);
  const people = useSetPopulation(villageId);
  const [tried, setTried] = useState<Partial<Record<CrowdSetting, number>>>({});
  const [typed, setTyped] = useState<string>();
  const inhabitants = Number(typed ?? crowd.inhabitants);
  const moved = KEYS.filter((k) => tried[k] !== undefined && tried[k] !== crowd.settings[k]);
  const title = (key: CrowdSetting) => n(`crowd.settings.${key}` as NebulaKey);
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-xs tracking-widest text-fg-2 uppercase">{n('crowd.title')}</h3>
      <p className="text-sm text-fg-2">
        {n('crowd.seen', { size: crowd.size, shown: crowd.shown })}
      </p>
      <div className="flex items-center gap-2">
        <Input
          type="number"
          min={0}
          aria-label={n('crowd.inhabitants')}
          value={typed ?? crowd.inhabitants}
          disabled={!manage}
          onChange={(e) => setTyped(e.target.value)}
        />
        {manage && (
          <ConfirmButton
            label={n('crowd.setInhabitants')}
            effect={n('crowd.effect', { from: crowd.inhabitants, to: inhabitants })}
            confirm={n('crowd.setInhabitants')}
            cancel={n('crowd.cancel')}
            pending={people.isPending || !(inhabitants >= 0) || inhabitants === crowd.inhabitants}
            onConfirm={() =>
              people.mutate(Math.round(inhabitants), { onSuccess: () => setTyped(undefined) })
            }
          />
        )}
      </div>
      {manage &&
        KEYS.map((key) => (
          <LeverSlider
            key={key}
            label={title(key)}
            value={tried[key] ?? crowd.settings[key] ?? 0}
            today={crowd.settings[key] ?? 0}
            max={CROWD_SETTINGS[key]}
            step={SHARES.includes(key) ? 0.01 : 1}
            format={(v) => (SHARES.includes(key) ? `${Math.round(v * 100)} %` : String(v))}
            onChange={(v) => setTried((t) => ({ ...t, [key]: v }))}
          />
        ))}
      {moved.length > 0 && (
        <Button
          size="sm"
          disabled={save.isPending}
          onClick={() =>
            save.mutate(
              { settings: Object.fromEntries(moved.map((k) => [k, tried[k] as number])) },
              { onSuccess: () => setTried({}) },
            )
          }
        >
          {n('crowd.save')}
        </Button>
      )}
    </section>
  );
}
