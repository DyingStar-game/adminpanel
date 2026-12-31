import { useDoings } from '~/hooks/useDoings';
import { useNebulaText } from '~/i18n';
import { useView } from '~/stores/view';
import { DoingLines } from '../DoingLines';

const SHOWN = 3;

/** The last things players did in a village; nothing where they did none. */
export function VillageDoings({ id }: { id: string }) {
  const { n } = useNebulaText();
  const openDesk = useView((s) => s.openDesk);
  const page = useDoings({ village: id }, SHOWN).data?.pages[0];
  if (!page?.items.length) return null;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">{n('tools.doings')}</h3>
      <DoingLines doings={page.items} currency={page.currency} />
      <button
        type="button"
        className="self-start text-xs text-link hover:underline"
        onClick={() => openDesk('doings')}
      >
        {n('doings.everywhere')}
      </button>
    </section>
  );
}
