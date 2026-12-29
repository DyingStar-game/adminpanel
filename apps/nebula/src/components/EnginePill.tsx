import { ChevronUpIcon } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useCan } from '@/hooks/useCan';
import { useSimulationState } from '@/hooks/useSimulation';
import { useForceTick, useSimulationRunning } from '@/hooks/useSimulationActions';
import { cn } from '@/lib/cn';
import { useAccess } from '~/hooks/useAccess';
import { useNebulaText } from '~/i18n';
import { ago } from '~/lib/words';
import { ConfirmButton } from './ConfirmButton';
import { Panel } from './Panel';

/** The engine of the world: whether it runs, and its few, rare switches. */
export function EnginePill() {
  const { n, locale } = useNebulaText();
  const access = useAccess();
  const can = useCan();
  const allowed = access({ service: 'universesimulator', permission: 'simulation.view' });
  const { data } = useSimulationState(allowed);
  const running = useSimulationRunning();
  const tick = useForceTick();
  if (!allowed || !data) return null;
  const { state, tickSeconds } = data;
  const status = state.paused ? 'paused' : state.lastError ? 'failed' : 'running';
  const last = state.lastTickAt
    ? n('engine.last', { ago: ago(state.lastTickAt, locale) })
    : n('engine.never');
  const done = (message: string) => ({
    onSuccess: () => void toast.success(message),
    onError: (error: Error) => void toast.error(error.message),
  });
  return (
    <Panel className="bottom-5 left-5">
      <Popover>
        <PopoverTrigger className="flex items-center gap-3 rounded-xl px-4 py-2 text-left outline-none hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-ring">
          <span
            aria-hidden
            className={cn(
              'size-2 rounded-full',
              status === 'running'
                ? 'bg-success'
                : status === 'paused'
                  ? 'bg-link'
                  : 'bg-destructive',
            )}
          />
          <span className="flex flex-col">
            <span className="text-sm font-medium">{n(`engine.${status}`)}</span>
            <span className="text-xs text-fg-2">{last}</span>
          </span>
          <ChevronUpIcon size={14} className="text-fg-3" aria-hidden />
        </PopoverTrigger>
        <PopoverContent side="top" align="start" className="flex w-80 flex-col gap-3">
          <h2 className="font-medium">{n('engine.title')}</h2>
          <p className="text-sm text-fg-2">
            {last}. {n('engine.every', { minutes: Math.round(tickSeconds / 60) })}.
          </p>
          {state.lastError && <p className="text-sm text-destructive">{state.lastError}</p>}
          {can('simulation.manage') && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={tick.isPending}
                onClick={() => tick.mutate(undefined, done(n('engine.ticked')))}
              >
                {n('engine.tick')}
              </Button>
              {state.paused ? (
                <Button
                  size="sm"
                  disabled={running.isPending}
                  onClick={() => running.mutate('resume', done(n('engine.done')))}
                >
                  {n('engine.resume')}
                </Button>
              ) : (
                <ConfirmButton
                  label={n('engine.pause')}
                  effect={n('engine.pauseEffect')}
                  confirm={n('engine.confirmPause')}
                  cancel={n('engine.cancel')}
                  pending={running.isPending}
                  onConfirm={() => running.mutate('pause', done(n('engine.done')))}
                />
              )}
            </div>
          )}
          {access({ service: 'npc', permission: 'npc.view' }) && (
            <Link
              to="/npcs"
              search={{ tab: 'roster', page: 1 }}
              className="text-sm text-link hover:underline"
            >
              {n('engine.npcs')}
            </Link>
          )}
        </PopoverContent>
      </Popover>
    </Panel>
  );
}
