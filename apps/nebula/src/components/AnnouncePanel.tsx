import { useDeferredValue, useState } from 'react';
import type { AnnouncementArea } from '@dyingstar-admin/schemas';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAnnounce, useAudience } from '~/hooks/usePeople';
import { useNebulaText } from '~/i18n';
import type { Body } from '~/lib/bodies';
import type { ZoneDraft } from '~/lib/zones';
import { useView } from '~/stores/view';
import { ConfirmButton } from './ConfirmButton';
import { ListPanel } from './ListPanel';
import { Tabs } from './Tabs';

const MAX = 500;
/** A village and its surroundings. */
const AROUND: ZoneDraft = { id: null, name: '', at: null, radiusM: 1000 };

/** Where an announcement is heard, in the frame of the body: heights do not count. */
function areaOf(body: Body, { at, radiusM }: ZoneDraft): AnnouncementArea | undefined {
  if (!at || !(radiusM > 0)) return undefined;
  const [x, y, z] = at.map((v) => v * body.radius) as [number, number, number];
  return { scene: body.model, position: { x, y, z }, radiusM };
}

/** A word to everybody in game, or to those around a place picked on the ground. */
export function AnnouncePanel({ body }: { body: Body | undefined }) {
  const { n } = useNebulaText();
  const { drawing, draw } = useView();
  const [text, setText] = useState('');
  const announce = useAnnounce();
  const area = body && drawing ? areaOf(body, drawing) : undefined;
  const placed = !drawing || !!area;
  const { data } = useAudience(useDeferredValue(area), placed);
  const audience = placed ? data?.audience : undefined;
  return (
    <ListPanel title={n('tools.announce')}>
      <Tabs
        label={n('announce.whom')}
        tabs={(['all', 'around'] as const).map((id) => ({ id, label: n(`announce.${id}`) }))}
        active={drawing ? 'around' : 'all'}
        onPick={(id) => draw(id === 'around' ? AROUND : null)}
      />
      {drawing && (
        <>
          {!area && <p className="text-sm text-fg-2">{n('announce.click')}</p>}
          <label className="flex flex-col gap-1 text-xs text-fg-2">
            {n('announce.radius')}
            <Input
              type="number"
              min={1}
              value={drawing.radiusM || ''}
              onChange={(event) => draw({ ...drawing, radiusM: Number(event.target.value) })}
            />
          </label>
        </>
      )}
      <Textarea
        value={text}
        maxLength={MAX}
        aria-label={n('announce.text')}
        placeholder={n('announce.text')}
        onChange={(event) => {
          setText(event.target.value);
          announce.reset();
        }}
      />
      {audience !== undefined && (
        <p role="status" className="text-sm text-fg-2">
          {n('announce.audience', { count: audience })}
        </p>
      )}
      {announce.isError && (
        <p role="alert" className="text-sm text-destructive">
          {n('desk.failed')}
        </p>
      )}
      {announce.data ? (
        <p role="status" className="text-sm text-success">
          {n('announce.done', { count: announce.data.delivered })}
        </p>
      ) : (
        !!audience &&
        text.trim() && (
          <ConfirmButton
            label={n('announce.do')}
            effect={n('announce.effect', { count: audience })}
            confirm={n('announce.do')}
            cancel={n('desk.back')}
            pending={announce.isPending}
            onConfirm={() => announce.mutate({ message: text.trim(), area })}
          />
        )
      )}
    </ListPanel>
  );
}
