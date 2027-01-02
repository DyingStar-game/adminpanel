import { useEffect } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api';
import { formatDistance } from '@/lib/format';
import { useCallWall } from '~/hooks/useWeather';
import { useSimulatedBody, type World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import type { Body } from '~/lib/bodies';
import { nearest } from '~/lib/marks';
import { useView } from '~/stores/view';
import { ConfirmButton } from './ConfirmButton';
import { LIST_PLACE, Panel } from './Panel';

/** A wall of dust wherever one clicks: over a village or in the middle of nowhere. */
export function DustWallPanel({ world, body }: { world: World; body: Body | undefined }) {
  const { n, locale } = useNebulaText();
  const { aiming, aim, openDesk } = useView();
  const home = useSimulatedBody();
  const here = !!body && body.id === home && world.groundRadius > 0;
  const call = useCallWall(body?.id ?? '');
  useEffect(() => {
    if (here) aim({ at: null });
    return () => aim(null);
  }, [here, aim]);
  const at = aiming?.at;
  const villages = world.marks.filter((m) => m.kind === 'village' && m.name);
  const close = at && body ? nearest(villages, at, body.radius) : null;
  const confirm = () => {
    if (!at) return;
    const [x, y, z] = at.map((c) => c * world.groundRadius) as [number, number, number];
    call.mutate(
      { x, y, z },
      {
        onSuccess: () => {
          toast.success(n('dustWall.done'));
          aim({ at: null });
        },
        onError: (error) =>
          void toast.error(
            error instanceof ApiError && error.status === 409 ? n('dustWall.noAir') : error.message,
          ),
      },
    );
  };
  return (
    <Panel aria-label={n('dustWall.title')} className={LIST_PLACE}>
      <h2 className="text-lg font-semibold">{n('dustWall.title')}</h2>
      <p role="status" className="text-sm text-fg-2">
        {!here
          ? n('dustWall.elsewhere')
          : !at
            ? n('dustWall.click')
            : close &&
              n('dustWall.near', {
                distance: formatDistance(close.distance, locale),
                village: close.mark.name ?? '',
              })}
      </p>
      <div className="flex flex-wrap gap-2">
        {at && (
          <ConfirmButton
            label={n('dustWall.call')}
            effect={n('dustWall.effect')}
            confirm={n('dustWall.confirm')}
            cancel={n('desk.back')}
            pending={call.isPending}
            onConfirm={confirm}
          />
        )}
        <Button size="sm" variant="ghost" onClick={() => openDesk(null)}>
          {n('engine.cancel')}
        </Button>
      </div>
    </Panel>
  );
}
