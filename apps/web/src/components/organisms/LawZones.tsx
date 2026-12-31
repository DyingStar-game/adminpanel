import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { LabelledField } from '@/components/molecules/LabelledField';
import { OptionSelect } from '@/components/molecules/OptionSelect';
import { ServiceNotice } from '@/components/molecules/ServiceNotice';
import { LawZoneMap, type ZoneShape } from '@/components/organisms/LawZoneMap';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useJurisdictions, useRemoveZone, useSaveZone, useZones } from '@/hooks/useLaws';
import { useLawText } from '@/hooks/useLawText';
import { ApiError } from '@/lib/api';
import { lawErrorKey } from '@/lib/lawErrors';

interface LawZonesProps {
  /** The power the zones are drawn for; unset: the one above all the others. */
  authorityId?: string | undefined;
  /** A zone was drawn, or moved. */
  onSaved?: (code: string) => void;
}

interface Draft extends ZoneShape {
  /** The zone moved; null for a new one. */
  id: string | null;
  name: string;
}
const NEW: Draft = { id: null, name: '', eastM: 0, northM: 0, radiusM: 30 };

/**
 * The zones of the laws, village by village (ADR 0034): points of interest of a power, drawn on the
 * map by a click. Those the game made (a depot) are shown, not moved.
 */
export function LawZones({ authorityId, onSaved }: LawZonesProps) {
  const { t } = useTranslation();
  const text = useLawText();
  const zones = useZones();
  const jurisdictions = useJurisdictions().data?.items ?? [];
  const save = useSaveZone();
  const remove = useRemoveZone();
  const authority = authorityId ?? text.topAuthority;
  const [chosen, setChosen] = useState<string>();
  const form = useForm<Draft>({ defaultValues: NEW });
  const draft = useWatch({ control: form.control }) as Draft;

  if (zones.isError) return <ServiceNotice message={t(lawErrorKey(zones.error))} />;
  if (!zones.data) return null;
  const places = zones.data.places.filter(({ placeId }) =>
    jurisdictions.some((j) => j.placeId === placeId && (!authority || j.over.includes(authority))),
  );
  const place = places.find((p) => p.placeId === chosen) ?? places[0];
  if (!place) return <p className="text-sm text-fg-3">{t('laws.zones.noPlace')}</p>;
  const here = zones.data.items.filter((z) => z.placeId === place.placeId);
  const pending = save.isPending || remove.isPending;

  const fails = (error: unknown) =>
    toast.error(error instanceof ApiError ? error.message : t('laws.unavailable'));
  const submit = form.handleSubmit(async ({ id, name, eastM, northM, radiusM }) => {
    if (!authority) return;
    try {
      const zone = await save.mutateAsync({
        id,
        zone: {
          authorityId: authority,
          placeId: place.placeId,
          name: name.trim(),
          eastM,
          northM,
          radiusM,
        },
      });
      toast.success(t('laws.zones.saved'));
      form.reset(NEW);
      if (zone) onSaved?.(zone.code);
    } catch (error) {
      fails(error);
    }
  });
  const erase = async (id: string) => {
    try {
      await remove.mutateAsync(id);
      toast.success(t('laws.zones.removed'));
      form.reset(NEW);
    } catch (error) {
      fails(error);
    }
  };

  const number = (field: 'eastM' | 'northM' | 'radiusM', min?: number) => (
    <LabelledField id={`zone-${field}`} label={t(`laws.zones.${field}`)}>
      <Input
        id={`zone-${field}`}
        type="number"
        min={min}
        {...form.register(field, { valueAsNumber: true })}
      />
    </LabelledField>
  );
  const shape = [draft.eastM, draft.northM, draft.radiusM];
  const ready = draft.name.trim() !== '' && shape.every(Number.isFinite) && draft.radiusM >= 2;

  return (
    <div className="grid gap-4 md:grid-cols-[1fr_16rem]">
      <div className="h-[28rem] overflow-hidden rounded-lg border">
        <LawZoneMap
          radiusM={place.radiusM}
          zones={here.filter((z) => z.id !== draft.id)}
          draft={shape.every(Number.isFinite) ? draft : null}
          onPlace={({ eastM, northM }) => {
            form.setValue('eastM', eastM);
            form.setValue('northM', northM);
          }}
        />
      </div>
      <div className="flex flex-col gap-3">
        <LabelledField id="zone-place" label={t('laws.zones.place')}>
          <OptionSelect<string>
            size="default"
            label={t('laws.zones.place')}
            value={place.placeId}
            options={places.map((p) => ({
              value: p.placeId,
              label: text.placeName(p.placeId),
            }))}
            onChange={(id) => {
              setChosen(id);
              form.reset(NEW);
            }}
            className="w-full"
          />
        </LabelledField>
        <p className="text-xs text-fg-3">{t('laws.zones.hint')}</p>
        <LabelledField id="zone-name" label={t('laws.zones.name')}>
          <Input id="zone-name" maxLength={80} {...form.register('name')} />
        </LabelledField>
        {number('radiusM', 2)}
        <div className="grid grid-cols-2 gap-3">
          {number('eastM')}
          {number('northM')}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            disabled={!ready || pending}
            onClick={() => void submit()}
          >
            {t(draft.id ? 'laws.zones.move' : 'laws.zones.draw')}
          </Button>
          {draft.id && (
            <>
              <Button type="button" size="sm" variant="outline" onClick={() => form.reset(NEW)}>
                {t('confirm.cancel')}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={pending}
                onClick={() => draft.id && void erase(draft.id)}
              >
                {t('laws.zones.remove')}
              </Button>
            </>
          )}
        </div>
        {here.some((z) => z.drawn) && (
          <div role="group" aria-label={t('laws.zones.drawn')} className="flex flex-col gap-1.5">
            <span className="text-xs text-fg-3">{t('laws.zones.drawn')}</span>
            <div className="flex flex-wrap gap-1.5">
              {here
                .filter((z) => z.drawn)
                .map(({ id, name, eastM, northM, radiusM }) => (
                  <Button
                    key={id}
                    type="button"
                    size="xs"
                    variant="outline"
                    aria-pressed={draft.id === id}
                    onClick={() =>
                      form.reset({
                        id,
                        name,
                        eastM: Math.round(eastM),
                        northM: Math.round(northM),
                        radiusM: Math.round(radiusM),
                      })
                    }
                  >
                    {name}
                  </Button>
                ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
