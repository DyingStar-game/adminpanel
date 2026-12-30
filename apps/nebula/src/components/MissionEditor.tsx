import { useState } from 'react';
import type { NewWrittenMission } from '@dyingstar-admin/contracts/universesimulator';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useIssuerPurse, useIssuers } from '~/hooks/useWrittenMissions';
import { useNebulaText } from '~/i18n';
import type { Mark } from '~/lib/marks';
import { newStep, readStep, within } from '~/lib/missionSteps';
import { ConfirmButton } from './ConfirmButton';
import { IssuerPurse } from './IssuerPurse';
import { MissionSteps } from './MissionSteps';

const LANGUAGES = ['fr', 'en'] as const;
/** The bounds of the simulator (its ADR 0032). */
const MOST = { players: 100, days: 30, credits: 100_000 };

interface MissionEditorProps {
  villages: readonly Mark[];
  pending: boolean;
  onSend: (mission: NewWrittenMission) => void;
  onClose: () => void;
}

/** A mission written by hand: who offers it, its steps, a title and a text in the languages of the game. */
export function MissionEditor({ villages, pending, onSend, onClose }: MissionEditorProps) {
  const { n } = useNebulaText();
  const [title, setTitle] = useState({ fr: '', en: '' });
  const [text, setText] = useState({ fr: '', en: '' });
  const [steps, setSteps] = useState([newStep(1)]);
  const { data: issuers = [] } = useIssuers();
  // The first is the power itself: who most often sends people somewhere.
  const [by, setBy] = useState<string>();
  const from = by ?? issuers[0]?.name ?? '';
  const issuer = issuers.find((i) => i.name.toLowerCase() === from.trim().toLowerCase());
  const { data: purse } = useIssuerPurse(issuer?.id);
  const [players, setPlayers] = useState('1');
  const [days, setDays] = useState('3');
  const [credits, setCredits] = useState('0');
  const known = steps.flatMap((s) => readStep(s, villages) ?? []);
  const numbers = {
    players: within(players, 1, MOST.players),
    days: within(days, 1, MOST.days),
    credits: within(credits, 0, MOST.credits),
  };
  const told = LANGUAGES.every((l) => title[l].trim() && text[l].trim());
  const paid = !numbers.credits || (!!purse && purse.balance >= numbers.credits);
  const ready =
    known.length === steps.length &&
    !!issuer &&
    paid &&
    told &&
    numbers.players !== null &&
    numbers.days !== null &&
    numbers.credits !== null;
  const field = 'flex flex-col gap-1 text-sm';
  return (
    <div className="-mr-2 flex min-h-0 flex-col gap-3 overflow-y-auto pr-2">
      <label className={field}>
        {n('written.issuer')}
        <Input
          list="written-issuers"
          value={from}
          aria-invalid={!!from && !issuer}
          onChange={(event) => setBy(event.target.value)}
        />
        <datalist id="written-issuers">
          {issuers.map((i) => (
            <option key={i.id} value={i.name}>
              {n(`written.natures.${i.nature}`)}
            </option>
          ))}
        </datalist>
      </label>
      <MissionSteps steps={steps} villages={villages} onChange={setSteps} />
      {LANGUAGES.map((l) => (
        <fieldset key={l} className="flex flex-col gap-2 rounded-lg border border-line-strong p-3">
          <legend className="px-1 text-xs text-fg-2">{n(`written.languages.${l}`)}</legend>
          <Input
            aria-label={`${n('written.name')} (${n(`written.languages.${l}`)})`}
            placeholder={n('written.name')}
            maxLength={120}
            value={title[l]}
            onChange={(event) => setTitle({ ...title, [l]: event.target.value })}
          />
          <Textarea
            aria-label={`${n('written.text')} (${n(`written.languages.${l}`)})`}
            placeholder={n('written.text')}
            maxLength={2000}
            value={text[l]}
            onChange={(event) => setText({ ...text, [l]: event.target.value })}
          />
        </fieldset>
      ))}
      <div className="grid grid-cols-3 gap-2">
        <label className={field}>
          {n('written.players')}
          <Input
            inputMode="numeric"
            value={players}
            aria-invalid={numbers.players === null}
            onChange={(event) => setPlayers(event.target.value)}
          />
        </label>
        <label className={field}>
          {n('written.days')}
          <Input
            inputMode="numeric"
            value={days}
            aria-invalid={numbers.days === null}
            onChange={(event) => setDays(event.target.value)}
          />
        </label>
        <label className={field}>
          {n('written.credits')}
          <Input
            inputMode="numeric"
            value={credits}
            aria-invalid={numbers.credits === null}
            onChange={(event) => setCredits(event.target.value)}
          />
        </label>
      </div>
      {issuer && !!numbers.credits && <IssuerPurse issuer={issuer} price={numbers.credits} />}
      <p className="text-xs text-fg-3">{n('written.hint')}</p>
      <div className="flex flex-wrap gap-2">
        {ready && (
          <ConfirmButton
            label={n('written.go')}
            effect={n(numbers.credits ? 'written.effectPaid' : 'written.effect', {
              credits: numbers.credits ?? 0,
              name: issuer.name,
            })}
            confirm={n('written.confirm')}
            cancel={n('desk.back')}
            pending={pending}
            onConfirm={() =>
              onSend({
                issuerId: issuer.id,
                steps: known,
                title,
                text,
                players: numbers.players ?? 1,
                hours: 24 * (numbers.days ?? 1),
                credits: numbers.credits ?? 0,
              })
            }
          />
        )}
        <Button variant="ghost" size="sm" onClick={onClose}>
          {n('desk.back')}
        </Button>
      </div>
    </div>
  );
}
