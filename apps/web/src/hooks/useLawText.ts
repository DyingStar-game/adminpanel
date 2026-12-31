import { useTranslation } from 'react-i18next';
import type {
  Law,
  LawAttribute,
  LawComparison,
  LawFinding,
  LawSanction,
  LawWords,
  LawZone,
} from '@dyingstar-admin/contracts/law';
import { useJurisdictions, useLawCatalogue, usePowers, useZones } from './useLaws';

/** The highest first. */
const LEVELS = ['federation', 'country', 'region', 'department', 'agglomeration', 'commune'];

/** The words of a law in the viewer's language: `law`'s own labels, and the rules as sentences. */
export function useLawText() {
  const { t, i18n } = useTranslation();
  const catalogue = useLawCatalogue().data;
  const acts = catalogue?.acts;
  const zones = useZones().data;
  const places = useJurisdictions().data?.items ?? [];
  const powers = usePowers().data?.items ?? [];
  const viewer = i18n.language.split('-')[0] ?? 'en';
  /** In the viewer's language, else in one it was written in. */
  const local = (text: LawWords) => text[viewer] ?? text.en ?? Object.values(text)[0] ?? '';
  const number = (value: number) => new Intl.NumberFormat(i18n.language).format(value);

  const attributeOf = (act: string, name: string): LawAttribute | undefined =>
    acts?.[act]?.attributes[name];
  const attribute = (act: string, name: string) => {
    const known = attributeOf(act, name);
    return known ? local(known.label) : name;
  };
  const unit = (act: string, name: string) => {
    const known = attributeOf(act, name)?.unit;
    return known === 'credits' ? t('laws.creditUnit') : (known ?? '');
  };
  const measure = (act: string, name: string, value: number) =>
    `${number(value)} ${unit(act, name)}`.trim();
  /** What was measured, for reading: a time of day in hours and minutes. */
  const seen = (act: string, name: string, v: number | string | string[]): string => {
    if (typeof v !== 'number') return [v].flat().map(value).join(', ');
    if (name !== 'hour') return measure(act, name, v);
    const minutes = Math.floor(v * 60);
    return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
  };
  /** A text value: the ones the game sends have words, another is shown as it is. */
  const value = (raw: string): string => {
    const zone = zones?.items.find((z) => z.code === raw);
    if (zone) return `${zoneName(zone)} (${placeName(zone.placeId)})`;
    if (raw.startsWith('poi:')) return t('laws.zones.gone');
    return t(`laws.values.${raw}` as never, { defaultValue: raw });
  };
  /** A zone the game made is named after its object (`M0002 — cargo_depot`): only what it is. */
  const zoneName = (zone: Pick<LawZone, 'name' | 'drawn'>) => {
    const object = zone.drawn ? undefined : zone.name.split(' — ')[1];
    return object
      ? t(`laws.zones.objects.${object}` as never, { defaultValue: zone.name })
      : zone.name;
  };
  const domain = (code: string) => t(`laws.domains.${code}` as never, { defaultValue: code });

  /** What a measure is compared with: a number, or another measure. */
  const compared = (
    act: string,
    name: string,
    v: Extract<LawComparison, { value: unknown }>['value'],
  ) => {
    if (typeof v === 'number') return measure(act, name, v);
    const { times = 1, plus = 0 } = v;
    const product = times === 1 ? '' : `${number(times)} × `;
    return `${product}${attribute(act, v.attribute)}${plus ? ` + ${measure(act, name, plus)}` : ''}`;
  };

  /** One comparison; a group of them is shown by `LawConditions`. */
  const condition = (act: string, c: LawComparison): string => {
    const name = attribute(act, c.attribute);
    switch (c.op) {
      case 'one_of':
      case 'none_of':
        return t(`laws.condition.${c.op}`, {
          name,
          values: c.values.map(value).join(', '),
        });
      case 'between':
        return t('laws.condition.between', {
          name,
          from: measure(act, c.attribute, c.from),
          to: measure(act, c.attribute, c.to),
        });
      default:
        return t(`laws.condition.${c.op}`, { name, value: compared(act, c.attribute, c.value) });
    }
  };

  const sanction = (act: string, s: LawSanction): string => {
    if (s.type === 'warning') return t('laws.sanction.warning');
    if (s.type === 'standing') {
      return t('laws.sanction.standing', { count: s.points, domain: domain(s.domain) });
    }
    if (s.type === 'praise') {
      return t('laws.sanction.praise', { count: s.points, domain: domain(s.domain) });
    }
    if (!s.per) return t(`laws.sanction.${s.type}`, { amount: number(s.amount) });
    return t(`laws.sanction.${s.type}${s.amount > 0 ? 'Plus' : 'Per'}`, {
      amount: number(s.amount),
      rate: number(s.per.rate),
      unit: unit(act, s.per.attribute),
      name: attribute(act, s.per.attribute),
      above: measure(act, s.per.attribute, s.per.above),
    });
  };

  const levelName = (level: string) => t(`laws.levels.${level}` as never, { defaultValue: '' });
  const powerName = (id: string) => {
    const power = powers.find((p) => p.id === id);
    if (!power) return undefined;
    const level = levelName(power.level);
    return level ? `${power.name} (${level})` : power.name;
  };
  const authorityName = (id: string) =>
    powerName(id) ?? places.find((p) => p.authorityId === id)?.authorityName ?? id.slice(0, 8);
  const placeName = (id: string) =>
    places.find((p) => p.placeId === id)?.name ?? powerName(id) ?? id.slice(0, 8);
  /** The powers that govern somewhere, the highest first. */
  const authorities = powers
    .filter((p) => p.places > 0)
    .sort(
      (a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || a.name.localeCompare(b.name),
    )
    .map((p) => ({ id: p.id, name: authorityName(p.id), parentId: p.parentId }));
  const tops = authorities.filter((a) => !authorities.some((b) => b.id === a.parentId));
  /**
   * Where a law of a power can apply: the powers below it that hold several places, then the places.
   * A commune is its village: it is not said twice.
   */
  const placesUnder = (authorityId: string) => {
    const under = places.filter((p) => p.over.includes(authorityId));
    const villages = new Set(places.map((p) => p.localId));
    const below = authorities.filter(
      (a) =>
        a.id !== authorityId &&
        !villages.has(a.id) &&
        under.some(
          (p) => p.over.indexOf(a.id) >= 0 && p.over.indexOf(a.id) < p.over.indexOf(authorityId),
        ),
    );
    return [
      ...below.map((a) => ({ value: a.id, label: a.name })),
      ...under.map((p) => ({ value: p.placeId, label: p.name })),
    ];
  };

  /** The zones a law of a power can name, the nearest names first. */
  const zonesUnder = (authorityId: string) => {
    const under = new Set(places.filter((p) => p.over.includes(authorityId)).map((p) => p.placeId));
    return (zones?.items ?? [])
      .filter((z) => under.has(z.placeId))
      .sort((a, b) => Number(b.drawn) - Number(a.drawn) || a.name.localeCompare(b.name))
      .map((z) => ({ value: z.code, label: value(z.code) }));
  };

  /** What a finding says, in the words of who writes laws. */
  const finding = (f: LawFinding): string => {
    const law = f.other
      ? `« ${local(f.other.title)} » (${authorityName(f.other.authorityId)}, ${t(f.other.enforced ? 'laws.state.inForce' : 'laws.state.trial')})`
      : '';
    const detail = f.detail ?? '';
    switch (f.code) {
      case 'punished_twice':
        return t(`laws.findings.punished_twice.${detail as 'same' | 'covered' | 'covers'}`, {
          law,
        });
      case 'exemption_undone':
      case 'undoes_exemption': {
        const spared = detail.startsWith('authorization:')
          ? t('laws.exemption.authorization', { code: detail.slice('authorization:'.length) })
          : t(`laws.exemptionTypes.${detail as 'member'}`);
        return t(`laws.findings.${f.code}`, { law, spared });
      }
      case 'unknown_value':
        return t('laws.findings.unknown_value', { detail });
      case 'unknown_zone':
      case 'zone_elsewhere':
        return t(`laws.findings.${f.code}`, { detail: value(`poi:${detail}`) });
      case 'unknown_place':
        return t('laws.findings.unknown_place', {
          detail: detail.split(', ').map(placeName).join(', '),
        });
      default:
        return t(`laws.findings.${f.code}`, { law });
    }
  };
  const scope = (law: Pick<Law, 'scope'>) =>
    law.scope.type === 'all'
      ? t('laws.scope.all')
      : t(`laws.scope.${law.scope.type}`, { places: law.scope.ids.map(placeName).join(', ') });

  return {
    local,
    /** The languages a law can be written in, as the viewer calls them, theirs first. */
    languages: [...(catalogue?.languages ?? [])]
      .sort((a, b) => Number(b === viewer) - Number(a === viewer))
      .map((code) => {
        const name = new Intl.DisplayNames([i18n.language], { type: 'language' }).of(code) ?? code;
        return { code, name: name.charAt(0).toLocaleUpperCase(i18n.language) + name.slice(1) };
      }),
    number,
    act: (code: string) => {
      const known = acts?.[code];
      return known ? local(known.label) : code;
    },
    attribute,
    unit,
    seen,
    value,
    domain,
    condition,
    sanction,
    scope,
    placeName,
    authorityName,
    authorities,
    /** The one power above all the others, when there is one: what a new law starts with. */
    topAuthority: tops.length === 1 ? tops[0]?.id : undefined,
    placesUnder,
    zoneName,
    zonesUnder,
    finding,
  };
}
