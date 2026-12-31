import { Button } from '@/components/ui/button';
import { useColleagues } from '~/hooks/useTeam';
import { useNebulaText } from '~/i18n';
import { useTeam } from '~/stores/team';
import { Panel } from './Panel';

/** While one follows someone's view: whose, and how to stop. Moving the map stops it too. */
export function FollowBanner() {
  const { n } = useNebulaText();
  const { following, follow } = useTeam();
  const leader = useColleagues().find((p) => p.user === following);
  if (!leader) return null;
  return (
    <Panel
      aria-label={n('team.follow')}
      className="top-18 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 px-4 py-2 text-sm"
    >
      {n('team.following', { name: leader.name ?? leader.user })}
      <Button size="sm" variant="outline" onClick={() => follow(null)}>
        {n('team.stop')}
      </Button>
    </Panel>
  );
}
