import { useState } from 'react';
import { OptionSelect } from '@/components/molecules/OptionSelect';
import { useNamePost } from '~/hooks/useVillageLife';
import { useNebulaText } from '~/i18n';
import { ageOf, characterOf, postText, type Notable, type Post } from '~/lib/life';
import { ConfirmButton } from '../ConfirmButton';
import { NotableLine } from './NotableLine';

const NOBODY = 'nobody';

interface VillagePostProps {
  post: Post;
  years: number;
  holder: Notable | undefined;
  /** Who may be named; nobody when the account may not name. */
  candidates: readonly Notable[];
}

/** A post of a village: who holds it, and giving it to someone else. */
export function VillagePost({ post, years, holder, candidates }: VillagePostProps) {
  const { n } = useNebulaText();
  const [chosen, setChosen] = useState<string>();
  const name = useNamePost(post.villageId);
  const title = postText(n, post.post);
  const about = (notable: Notable) => {
    const character = characterOf(notable);
    return [
      n('folk.age', { count: ageOf(notable, years) }),
      ...(character === null
        ? []
        : [n('folk.character', { percent: Math.round(character * 100) })]),
    ].join(' · ');
  };
  const others = candidates.filter((c) => c.id !== post.holder);
  const options = [
    ...others.map((c) => ({ value: c.id, label: about(c) })),
    ...(post.holder && candidates.length > 0 ? [{ value: NOBODY, label: n('folk.nobody') }] : []),
  ];
  return (
    <div className="flex flex-col gap-2 border-l-2 border-line-strong pl-3">
      <h4 className="text-sm">{title}</h4>
      {holder ? (
        <NotableLine notable={holder} years={years} />
      ) : (
        <p className="text-sm text-amber-400">{n('folk.vacant')}</p>
      )}
      {options.length > 0 && (
        <OptionSelect<string>
          label={n('folk.name', { post: title })}
          placeholder={n('folk.choose')}
          value={chosen}
          options={options}
          onChange={setChosen}
        />
      )}
      {chosen && (
        <ConfirmButton
          label={n('folk.confirm')}
          effect={n(chosen === NOBODY ? 'folk.effectNobody' : 'folk.effect', { post: title })}
          confirm={n('folk.confirm')}
          cancel={n('desk.back')}
          pending={name.isPending}
          onConfirm={() =>
            name.mutate(
              { post: post.post, notableId: chosen === NOBODY ? null : chosen },
              { onSuccess: () => setChosen(undefined) },
            )
          }
        />
      )}
      {name.isError && (
        <p role="alert" className="text-sm text-destructive">
          {n('desk.failed')}
        </p>
      )}
    </div>
  );
}
