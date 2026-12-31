import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { OptionSelect } from '@/components/molecules/OptionSelect';
import { Pagination } from '@/components/molecules/Pagination';
import { useOffences } from '@/hooks/useLaws';
import { lawErrorKey } from '@/lib/lawErrors';
import { LAWS_PAGE_SIZE, OFFENCE_STATUSES } from '@/lib/laws';
import { useNebulaText } from '~/i18n';
import { ListPanel } from './ListPanel';
import { OffenceLines } from './OffenceLines';

const ALL = 'all';

/** The offences of everywhere, the newest first. */
export function OffencesPanel() {
  const { t } = useTranslation();
  const { n } = useNebulaText();
  const [status, setStatus] = useState<string>(ALL);
  const [page, setPage] = useState(1);
  const { data, error } = useOffences({ status: status === ALL ? undefined : status }, page);
  return (
    <ListPanel title={n('tools.offences')}>
      <OptionSelect<string>
        label={t('laws.offences.status')}
        value={status}
        options={[
          { value: ALL, label: n('law.anyStatus') },
          ...OFFENCE_STATUSES.map((s) => ({ value: s, label: t(`laws.offences.statuses.${s}`) })),
        ]}
        onChange={(next) => {
          setStatus(next);
          setPage(1);
        }}
      />
      {error && <p className="text-sm text-fg-2">{t(lawErrorKey(error))}</p>}
      {data?.items.length === 0 && <p className="text-sm text-fg-2">{t('laws.offences.none')}</p>}
      <div className="-mr-2 min-h-0 overflow-y-auto pr-2">
        <OffenceLines offences={data?.items ?? []} laws />
      </div>
      {data && data.total > LAWS_PAGE_SIZE && (
        <Pagination
          page={page}
          pageSize={LAWS_PAGE_SIZE}
          total={data.total}
          onPageChange={setPage}
        />
      )}
    </ListPanel>
  );
}
