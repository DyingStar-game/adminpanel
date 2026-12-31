import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { i18n } from '@/i18n';
import { en } from './en';
import { fr } from './fr';

/** Dotted paths of the texts, so that a missing one does not compile. */
type Paths<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Paths<T[K], `${P}${K}.`>;
}[keyof T & string];
/** Plural forms are asked for by their stem. */
type Stem<K extends string> = K extends `${infer S}_one` | `${infer S}_other` ? S : K;
export type NebulaKey = Stem<Paths<typeof en>>;

i18n.addResourceBundle('en', 'nebula', en);
i18n.addResourceBundle('fr', 'nebula', fr);

export type NebulaText = (key: NebulaKey, values?: Record<string, string | number>) => string;

/** Nebula's own texts; the panel's keep `useTranslation()`. */
export function useNebulaText() {
  const { i18n: current } = useTranslation();
  const locale = current.language;
  const n: NebulaText = useCallback(
    (key, values) =>
      (current.getFixedT(locale, 'nebula' as never) as unknown as NebulaText)(key, values),
    [current, locale],
  );
  return { n, locale };
}
