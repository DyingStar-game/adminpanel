import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EntityPicker } from '@/components/molecules/EntityPicker';
import { OptionSelect } from '@/components/molecules/OptionSelect';
import { ProfilePicker } from '@/components/organisms/ProfilePicker';
import { Input } from '@/components/ui/input';
import { useCan } from '@/hooks/useCan';
import { useLawText } from '@/hooks/useLawText';
import { useCorporations } from '@/hooks/useOrganisations';
import { usePanel } from '@/hooks/usePanel';

interface HolderFieldProps {
  id: string;
  type: 'player' | 'corporation' | 'power';
  value: string;
  onChange: (id: string) => void;
}

/**
 * A player, a corporation or a power a law spares or authorises: searched by name for who may read
 * `social`, else typed as an id (a narrator without a moderation role).
 */
export function HolderField({ id, type, value, onChange }: HolderFieldProps) {
  const { t } = useTranslation();
  const text = useLawText();
  const can = useCan();
  const { services } = usePanel();
  const [search, setSearch] = useState('');
  const social = services.includes('social') && can('social.moderate');
  const corporations = useCorporations(search, 1, social && type === 'corporation');
  const label = t(`laws.holder.${type}`);

  if (type === 'power') {
    return (
      <OptionSelect<string>
        size="default"
        label={label}
        value={value || undefined}
        options={text.authorities.map((a) => ({ value: a.id, label: a.name }))}
        onChange={onChange}
        className="w-full"
      />
    );
  }
  if (!social) {
    return (
      <Input
        id={id}
        aria-label={label}
        aria-describedby={`${id}-message`}
        value={value}
        placeholder={t('laws.holder.id')}
        onChange={(event) => onChange(event.target.value.trim())}
      />
    );
  }
  if (type === 'player') {
    return <ProfilePicker label={label} value={value || null} onChange={onChange} />;
  }
  return (
    <EntityPicker
      options={(corporations.data?.items ?? []).map((c) => ({
        uuid: c.id,
        label: c.name,
        objectType: 'corporation',
        hint: c.ticker,
      }))}
      value={value || null}
      onChange={onChange}
      onQueryChange={setSearch}
      labels={{ field: label, empty: t('laws.holder.none') }}
    />
  );
}
