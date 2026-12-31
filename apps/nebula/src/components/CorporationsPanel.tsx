import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pagination } from '@/components/molecules/Pagination';
import { CorporationDialog } from '@/components/organisms/CorporationDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCorporations } from '@/hooks/useOrganisations';
import { MODERATION_PAGE_SIZE } from '@/lib/moderationSearch';
import { useAccess } from '~/hooks/useAccess';
import { useNebulaText } from '~/i18n';
import { useView } from '~/stores/view';
import { DeskRow } from './desk/DeskRow';
import { ListPanel } from './ListPanel';

/** Every corporation, by name or ticker; who may creates one. */
export function CorporationsPanel() {
  const { t } = useTranslation();
  const { n } = useNebulaText();
  const { selection, select } = useView();
  const manages = useAccess()({
    service: 'social-management',
    permission: 'social.corporationWrite',
  });
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const { data, isError } = useCorporations(filter.trim(), page);
  const open = (id: string) => select({ kind: 'corporation', id });
  return (
    <ListPanel title={n('tools.corporations')}>
      <Input
        type="search"
        value={filter}
        placeholder={n('list.filter')}
        aria-label={n('list.filter')}
        onChange={(event) => {
          setFilter(event.target.value);
          setPage(1);
        }}
      />
      {isError && <p className="text-sm text-fg-2">{n('desk.unavailable')}</p>}
      {data?.items.length === 0 && <p className="text-sm text-fg-2">{n('corporation.none')}</p>}
      <ul className="-mx-2 min-h-0 overflow-y-auto">
        {data?.items.map((c) => (
          <li key={c.id}>
            <DeskRow
              title={c.name}
              detail={c.ticker}
              aside={n('power.members', { count: c.memberCount })}
              picked={selection?.id === c.id}
              onPick={() => open(c.id)}
            />
          </li>
        ))}
      </ul>
      {data && data.total > MODERATION_PAGE_SIZE && (
        <Pagination
          page={page}
          pageSize={MODERATION_PAGE_SIZE}
          total={data.total}
          onPageChange={setPage}
        />
      )}
      {manages && (
        <Button
          size="sm"
          variant="ghost"
          className="self-start text-fg-2"
          onClick={() => setCreating(true)}
        >
          {t('organisations.manage.createCorporation')}
        </Button>
      )}
      {creating && <CorporationDialog onClose={() => setCreating(false)} onCreated={open} />}
    </ListPanel>
  );
}
