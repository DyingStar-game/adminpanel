import { latLonOf } from '@dyingstar-admin/schemas';
import { formatLatLon } from '@/lib/bodyMap';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CheckNotice } from '@/components/organisms/CheckNotice';
import { formatDistance } from '@/lib/format';
import { useItemActions } from '@/stores/itemActions';
import { usePlacement } from '~/hooks/usePlacement';
import { usePlacing } from '~/hooks/usePlacing';
import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import type { Body } from '~/lib/bodies';
import { groundDistance } from '~/lib/marks';
import { useView } from '~/stores/view';
import { ConfirmButton } from './ConfirmButton';
import { LIST_PLACE, Panel } from './Panel';

/** Beyond this, the ground's height is taken from too far to be trusted (metres). */
const FAR = 100;

/** Moving, copying or creating a thing: a click on the ground, a turn, then two clicks to do it. */
export function PlaceObject({ world, body }: { world: World; body: Body }) {
  const { n, locale } = useNebulaText();
  const place = useView((s) => s.place);
  const create = useItemActions((s) => s.create);
  const placement = usePlacement(world, body);
  const work = usePlacing(placement, body.model);
  if (!placement) return null;
  const { placing, ground, preset, stuck, from } = placement;
  const { act, at, name, scene, turn, lift } = placing;
  const title = n(`placing.${act}.title`, { name });
  const said = stuck
    ? n('placing.stuck')
    : !at
      ? n('placing.click')
      : from
        ? n('placing.away', {
            distance: formatDistance(groundDistance(from, at, body.radius), locale),
          })
        : n('placing.again');
  return (
    <Panel aria-label={title} className={LIST_PLACE}>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p role="status" className="text-sm text-fg-2">
        {said}
      </p>
      {work.sends ? (
        <p className="text-sm text-fg-2">{n('placing.live')}</p>
      ) : (
        (placing.of?.kind === 'player' || placing.of?.kind === 'npc') && (
          <p className="text-sm text-amber-400">{n('placing.savedOnly')}</p>
        )
      )}
      {ground && (
        <>
          <label className="flex flex-col gap-1 text-xs text-fg-2">
            {n('placing.turn', { degrees: turn })}
            <input
              type="range"
              min={-180}
              max={180}
              step={5}
              value={turn}
              className="accent-link"
              onChange={(event) => place({ ...placing, turn: Number(event.target.value) })}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-fg-2">
            {n('placing.lift')}
            <Input
              type="number"
              step={0.5}
              value={lift}
              onChange={(event) => place({ ...placing, lift: Number(event.target.value) })}
            />
          </label>
          <p className={ground.distance > FAR ? 'text-xs text-amber-400' : 'text-xs text-fg-3'}>
            {n('placing.ground', { distance: formatDistance(ground.distance, locale) })}
          </p>
        </>
      )}
      <CheckNotice findings={work.findings} general={work.findings} failed={work.unchecked} />
      {work.problem && (
        <p role="alert" className="text-sm text-destructive">
          {work.problem === 'moved' ? n('placing.moved') : work.problem}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {preset && at && scene && (
          <Button
            size="sm"
            onClick={() => {
              const { lat, lon } = latLonOf(at);
              create({
                parentId: body.id,
                objectType: scene.objectType || undefined,
                place: {
                  preset,
                  label: formatLatLon(lat, lon),
                  scenename: scene.scenename,
                },
              });
            }}
          >
            {n('placing.new.do')}
          </Button>
        )}
        {preset && act !== 'new' && (
          <ConfirmButton
            label={n(work.anyway ? 'placing.anyway' : `placing.${act}.do`)}
            effect={
              act === 'copy'
                ? n('placing.copy.effect', { count: work.contents })
                : n('placing.move.effect')
            }
            confirm={n(`placing.${act}.do`)}
            cancel={n('desk.back')}
            pending={work.pending}
            onConfirm={() => void work.run()}
          />
        )}
        <Button size="sm" variant="ghost" onClick={() => place(null)}>
          {n('engine.cancel')}
        </Button>
      </div>
    </Panel>
  );
}
