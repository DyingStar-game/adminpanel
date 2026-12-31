import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { OptionSelect } from '@/components/molecules/OptionSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { stands, useEveryLaw, useLawFindings } from '@/hooks/useLaws';
import { useLawText } from '@/hooks/useLawText';
import { lawErrorKey } from '@/lib/lawErrors';
import { lawState } from '@/lib/laws';
import { useNebulaText } from '~/i18n';
import { useView } from '~/stores/view';
import { DeskRow } from './desk/DeskRow';
import { ListPanel } from './ListPanel';

const ALL = 'all';
const ROWS = 50;

/** The laws that stand, of every power or of one: each opens as sentences. */
export function LawsPanel() {
  const { t } = useTranslation();
  const { n } = useNebulaText();
  const text = useLawText();
  const { selection, select, lawsOf, showLaws } = useView();
  const [filter, setFilter] = useState('');
  const [over, setOver] = useState(false);
  const { data, error } = useEveryLaw(lawsOf);
  const wanted = filter.trim().toLowerCase();
  const found = (data ?? []).filter(
    (law) => stands(law) !== over && text.local(law.title).toLowerCase().includes(wanted),
  );
  const wrong = new Set(
    useLawFindings()
      .data?.items.filter((i) => i.findings.length > 0)
      .map((i) => i.lawId),
  );
  return (
    <ListPanel title={n('tools.laws')}>
      {text.authorities.length > 1 && (
        <OptionSelect<string>
          label={t('laws.columns.authority')}
          value={lawsOf ?? ALL}
          options={[
            { value: ALL, label: t('laws.allAuthorities') },
            ...text.authorities.map(({ id, name }) => ({ value: id, label: name })),
          ]}
          onChange={(id) => showLaws(id === ALL ? undefined : id)}
        />
      )}
      {error && <p className="text-sm text-fg-2">{t(lawErrorKey(error))}</p>}
      <Input
        type="search"
        value={filter}
        placeholder={n('list.filter')}
        aria-label={n('list.filter')}
        onChange={(event) => setFilter(event.target.value)}
      />
      <div role="group" aria-label={n('law.which')} className="flex gap-1">
        {[false, true].map((past) => (
          <Button
            key={String(past)}
            size="sm"
            variant={past === over ? 'secondary' : 'ghost'}
            aria-pressed={past === over}
            onClick={() => setOver(past)}
          >
            {n(past ? 'law.over' : 'law.standing')}
          </Button>
        ))}
      </div>
      {data && found.length === 0 && <p className="text-sm text-fg-2">{n('law.none')}</p>}
      <ul className="-mx-2 min-h-0 overflow-y-auto">
        {found.slice(0, ROWS).map((law) => (
          <li key={law.id}>
            <DeskRow
              title={text.local(law.title)}
              detail={`${text.act(law.act)} · ${text.scope(law)}`}
              aside={
                <span className={wrong.has(law.id) ? 'text-amber-400' : undefined}>
                  {wrong.has(law.id) ? n('law.toCheck') : t(`laws.state.${lawState(law)}`)}
                </span>
              }
              picked={selection?.id === law.id}
              onPick={() => select({ kind: 'law', id: law.id })}
            />
          </li>
        ))}
      </ul>
      {found.length > ROWS && (
        <p className="text-xs text-fg-3">{n('list.shown', { shown: ROWS, total: found.length })}</p>
      )}
      <Button size="sm" variant="ghost" className="self-start text-fg-2" asChild>
        <Link to="/laws/new">{t('laws.new')}</Link>
      </Button>
    </ListPanel>
  );
}
