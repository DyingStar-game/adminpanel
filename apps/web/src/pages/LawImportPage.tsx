import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeftIcon } from 'lucide-react';
import { toast } from 'sonner';
import { JsonDropField } from '@/components/molecules/JsonDropField';
import { OptionSelect } from '@/components/molecules/OptionSelect';
import { ServiceNotice } from '@/components/molecules/ServiceNotice';
import { LawImportRow } from '@/components/organisms/LawImportRow';
import { ServicePageLayout } from '@/components/templates/ServicePageLayout';
import { Button } from '@/components/ui/button';
import { useLawGround } from '@/hooks/useLawExport';
import { useCreateLaws, useLawReviews, usePowers } from '@/hooks/useLaws';
import { useLawText } from '@/hooks/useLawText';
import { ApiError } from '@/lib/api';
import { lawErrorKey } from '@/lib/lawErrors';
import {
  draftToReview,
  findHere,
  LAW_FILE_MAX_BYTES,
  LAW_FILE_MAX_LAWS,
  lawFromFile,
  parseLawFile,
  referencesOf,
  sparesById,
} from '@/lib/lawFile';

interface LawImportPageProps {
  onBack: () => void;
  onOpenLaw: (id: string) => void;
}

/** What became of the laws of the file sent, by their place in it. */
type Outcomes = Record<number, { id: string } | { refusal: string }>;

/**
 * Imports the laws of a file (ADR 0034): the power that receives them, what their zones and places are
 * here, what `law` says of each beside those that stand; then they are written, on trial.
 */
export function LawImportPage({ onBack, onOpenLaw }: LawImportPageProps) {
  const { t } = useTranslation();
  const text = useLawText();
  const ground = useLawGround();
  const powers = usePowers();
  const create = useCreateLaws();
  const [content, setContent] = useState('');
  const [chosenPower, setChosenPower] = useState<string>();
  /** What somebody said a zone or a place of the file is here. */
  const [chosen, setChosen] = useState<Record<string, string>>({});
  /** The laws somebody chose to import or to leave, by their place in the file. */
  const [picked, setPicked] = useState<Record<number, boolean>>({});
  const [outcomes, setOutcomes] = useState<Outcomes>({});

  const parsed = useMemo(() => (content.trim() ? parseLawFile(content) : null), [content]);
  const error = parsed && 'error' in parsed ? parsed.error : undefined;
  const file = parsed && !('error' in parsed) ? parsed : null;
  const authorityId = chosenPower ?? text.topAuthority;

  const laws = file?.laws ?? [];
  const references = [...new Set(laws.flatMap((law) => (law ? referencesOf(law) : [])))];
  const found = (id: string) =>
    file && ground && authorityId ? findHere(id, file.names, ground, authorityId) : undefined;
  const here = (id: string) => chosen[id] ?? found(id);
  const drafts = laws.map((law) =>
    law && ground && authorityId ? lawFromFile(law, authorityId, here) : null,
  );
  const idOf = (i: number) => {
    const outcome = outcomes[i];
    return outcome && 'id' in outcome ? outcome.id : undefined;
  };
  const reviews = useLawReviews(
    drafts.map((draft, i) => (draft && !idOf(i) ? draftToReview(draft) : null)),
  );
  const messageOf = (e: unknown) => (e instanceof ApiError ? e.message : t('laws.unavailable'));
  const refusalOf = (i: number) => {
    const outcome = outcomes[i];
    if (outcome && 'refusal' in outcome) return outcome.refusal;
    const failed = reviews[i]?.error;
    return failed ? messageOf(failed) : undefined;
  };
  /** Reviewed, not refused by the review, not written yet: a write that failed can be tried again. */
  const ready = (i: number) => {
    const findings = reviews[i]?.data?.findings;
    return (
      !!drafts[i] &&
      !idOf(i) &&
      !reviews[i]?.error &&
      !!findings &&
      findings.every((f) => f.severity !== 'error')
    );
  };
  /** A law that stands here already, the same, is left out unless somebody asks for it. */
  const taken = (i: number) =>
    picked[i] ??
    !reviews[i]?.data?.findings.some((f) => f.code === 'punished_twice' && f.detail === 'same');
  const toSend = laws.flatMap((_, i) => (ready(i) && taken(i) ? [i] : []));

  /** Another file: nothing said about the one before holds. */
  const load = (next: string) => {
    setContent(next);
    setChosen({});
    setPicked({});
    setOutcomes({});
  };
  const changePower = (id: string) => {
    setChosenPower(id);
    setChosen({});
    setOutcomes({});
  };
  const send = async () => {
    const sent = toSend.flatMap((i) => {
      const draft = drafts[i];
      return draft ? [{ i, draft }] : [];
    });
    const results = await create.mutateAsync(sent.map(({ draft }) => draft));
    const news: Outcomes = {};
    results.forEach((result, n) => {
      const row = sent[n];
      if (!row) return;
      news[row.i] = 'id' in result ? result : { refusal: messageOf(result.error) };
    });
    setOutcomes((before) => ({ ...before, ...news }));
    const written = results.filter((r) => 'id' in r).length;
    if (written > 0) toast.success(t('laws.file.sent', { count: written }));
    const refused = results.length - written;
    if (refused > 0) toast.error(t('laws.file.refused', { count: refused }));
  };

  const back = (
    <Button variant="outline" size="sm" onClick={onBack}>
      <ArrowLeftIcon />
      {t('laws.back')}
    </Button>
  );
  if (powers.isError) {
    return (
      <ServicePageLayout title={t('laws.file.import')} actions={back}>
        <ServiceNotice message={t(lawErrorKey(powers.error))} />
      </ServicePageLayout>
    );
  }

  const referenceLabel = (id: string) => {
    const known = file && Object.hasOwn(file.names, id) ? file.names[id] : undefined;
    if (!known) return t('laws.file.unknown', { id: id.replace('poi:', '').slice(0, 8) });
    return known.place ? `${known.name} (${known.place})` : known.name;
  };

  return (
    <ServicePageLayout
      title={t('laws.file.import')}
      meta={<p className="text-sm text-fg-3">{t('laws.file.lead')}</p>}
      actions={back}
    >
      <section className="flex flex-col gap-2">
        <JsonDropField
          id="laws-json"
          value={content}
          onChange={load}
          onFile={load}
          onTooLarge={(name) => toast.error(t('laws.file.tooLarge', { name }))}
          maxBytes={LAW_FILE_MAX_BYTES}
          invalid={!!error}
          labels={{
            field: t('laws.file.input'),
            drop: t('laws.file.drop'),
            pick: t('laws.file.pick'),
            placeholder: '{ "format": "dyingstar-laws", … }',
          }}
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {t(`laws.file.errors.${error}`, { max: LAW_FILE_MAX_LAWS })}
          </p>
        )}
      </section>
      {file && (
        <>
          <div className="flex items-center gap-3 text-sm">
            <span>{t('laws.file.power')}</span>
            <OptionSelect<string>
              size="default"
              label={t('laws.file.power')}
              placeholder={t('laws.file.choosePower')}
              value={authorityId}
              options={text.authorities.map((a) => ({ value: a.id, label: a.name }))}
              onChange={changePower}
            />
          </div>
          {authorityId && references.length > 0 && (
            <section className="flex flex-col gap-3 rounded-lg border p-4">
              <h2 className="font-semibold">{t('laws.file.references')}</h2>
              <p className="text-sm text-fg-3">{t('laws.file.referencesHint')}</p>
              <ul className="flex flex-col gap-2 text-sm">
                {references.map((id) => {
                  const zone = id.startsWith('poi:');
                  const options = zone
                    ? text.zonesUnder(authorityId)
                    : text.placesUnder(authorityId);
                  const value = here(id);
                  // A commune is not offered beside its village, but a law may name it.
                  if (value && !options.some((o) => o.value === value)) {
                    options.push({ value, label: text.placeName(value) });
                  }
                  return (
                    <li key={id} className="flex flex-wrap items-center gap-3">
                      <span className="min-w-48">{referenceLabel(id)}</span>
                      <span aria-hidden>→</span>
                      {zone && options.length === 0 ? (
                        <span className="text-fg-3">{t('laws.file.nothingHere')}</span>
                      ) : (
                        <OptionSelect<string>
                          size="default"
                          label={referenceLabel(id)}
                          placeholder={t('laws.file.choose')}
                          value={value}
                          options={options}
                          onChange={(to) => {
                            setChosen((before) => ({ ...before, [id]: to }));
                            setOutcomes((before) =>
                              Object.fromEntries(
                                Object.entries(before).filter(([, outcome]) => 'id' in outcome),
                              ),
                            );
                          }}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          {authorityId && ground && (
            <section className="flex flex-col gap-3">
              <h2 className="font-semibold">{t('laws.file.laws')}</h2>
              <ul aria-label={t('laws.file.laws')} className="flex flex-col gap-3">
                {laws.map((law, i) =>
                  law ? (
                    <LawImportRow
                      key={i}
                      law={law}
                      draft={drafts[i] ?? null}
                      findings={reviews[i]?.data?.findings}
                      refusal={refusalOf(i)}
                      byId={sparesById(law)}
                      taken={taken(i)}
                      ready={ready(i)}
                      importedId={idOf(i)}
                      onTake={(take) => setPicked((before) => ({ ...before, [i]: take }))}
                      onOpen={onOpenLaw}
                    />
                  ) : (
                    <li key={i} className="rounded-lg border p-4 text-sm text-destructive">
                      {t('laws.file.unreadable', { n: i + 1 })}
                    </li>
                  ),
                )}
              </ul>
              <Button
                className="self-start"
                disabled={toSend.length === 0 || create.isPending}
                onClick={() => void send()}
              >
                {t('laws.file.send', { count: toSend.length })}
              </Button>
            </section>
          )}
        </>
      )}
    </ServicePageLayout>
  );
}
