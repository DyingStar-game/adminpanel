import { toast } from 'sonner';
import { useCan } from '@/hooks/useCan';
import { useBreakMachine, useMachines } from '~/hooks/useMachines';
import { useNebulaText, type NebulaKey } from '~/i18n';
import { ConfirmButton } from '../ConfirmButton';

/** The kinds the game has today; another one goes by the name the game gives it. */
const KINDS = ['crusher', 'refinery', 'kiosk', 'teleporter', 'dispenser', 'depot'];

/** The machines of a village, or the one an object is: which run, and breaking the chosen one. */
export function Machines({ village, id }: { village?: string; id?: string }) {
  const { n } = useNebulaText();
  const can = useCan();
  const machines = useMachines(village ? { village } : { id: id ?? '' });
  const breakDown = useBreakMachine();
  if (machines.length === 0) return null;
  // One at a time in a village: what the simulator would refuse is not offered.
  const offers = can('events.plan') && !machines.some((m) => m.broken);
  const nameOf = (kind: string) =>
    KINDS.includes(kind) ? n(`machines.kinds.${kind}` as NebulaKey) : kind;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">{n('machines.title')}</h3>
      <ul className="flex flex-col gap-1.5">
        {machines.map((machine) => (
          <li
            key={machine.id}
            className="flex flex-wrap items-center justify-between gap-2 text-sm"
          >
            <span>{nameOf(machine.kind)}</span>
            {machine.broken ? (
              <span className="text-amber-400">{n('machines.broken')}</span>
            ) : (
              offers && (
                <ConfirmButton
                  label={n('machines.break')}
                  effect={n('machines.effect')}
                  confirm={n('machines.confirm')}
                  cancel={n('engine.cancel')}
                  pending={breakDown.isPending}
                  onConfirm={() =>
                    breakDown.mutate(machine.id, {
                      onSuccess: () => void toast.success(n('machines.done')),
                      onError: (error) => void toast.error(error.message),
                    })
                  }
                />
              )
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
