import { useNpc } from '@/hooks/useNpcs';
import { formatAmount } from '@/lib/economy';
import { useAccess } from '~/hooks/useAccess';
import { useNebulaText } from '~/i18n';
import { ageOf, characterOf, type Notable } from '~/lib/life';
import { useView } from '~/stores/view';

interface NotableLineProps {
  notable: Notable;
  /** The engine's clock. */
  years: number;
  posts?: readonly string[];
}

/** Someone of a village. Only who has a body in the game has a name, and a sheet of their own. */
export function NotableLine({ notable, years, posts = [] }: NotableLineProps) {
  const { n, locale } = useNebulaText();
  const meets = useAccess()({ service: 'npc', permission: 'npc.view' });
  const character = characterOf(notable);
  const about = [
    ...posts,
    (notable.parentA ?? notable.parentB) && n('folk.bornHere'),
    character !== null && n('folk.character', { percent: Math.round(character * 100) }),
    notable.wealthShare > 0 && formatAmount(notable.wealthShare, 'credits', locale),
  ].filter(Boolean);
  return (
    <div className="text-sm">
      <p className="flex justify-between gap-2">
        <span>{n('folk.age', { count: ageOf(notable, years) })}</span>
        {meets && notable.npcId && <Body npc={notable.npcId} />}
      </p>
      {about.length > 0 && <p className="text-xs text-fg-3">{about.join(' · ')}</p>}
    </div>
  );
}

/** The character of the game that is them. */
function Body({ npc }: { npc: string }) {
  const { n } = useNebulaText();
  const goTo = useView((s) => s.goTo);
  const { data } = useNpc(npc);
  return (
    <button
      type="button"
      className="truncate text-link hover:underline"
      onClick={() => goTo({ kind: 'npc', id: npc })}
    >
      {data?.npc.displayName ?? n('folk.meet')}
    </button>
  );
}
