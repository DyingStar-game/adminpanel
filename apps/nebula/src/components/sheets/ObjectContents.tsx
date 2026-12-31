import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import type { Item } from '@dyingstar-admin/schemas';
import { useItemsPage } from '@/hooks/queries';
import { itemLabel } from '@/lib/itemLabel';
import { schematicFor } from '@/lib/schematics';
import { useNebulaText, type NebulaText } from '~/i18n';
import { crateStory } from '~/lib/crate';
import { factsOf } from '~/lib/facts';
import { mineralText, partText, slotText, typeText } from '~/lib/words';
import { VehicleDrawing } from './VehicleDrawing';

const SHOWN = 6;
/** A truck's parts and its load are told apart from one reading. */
const ABOARD = 50;
const LINK = 'truncate text-link hover:underline';

interface ObjectContentsProps {
  item: Item;
  /** What it is placed in, when that is not the body itself. */
  holder: Item | undefined;
}

interface Row {
  key: string;
  /** Unset: an empty place. */
  item?: Item;
  name: string;
  detail: ReactNode;
}

/** A thing by what it holds and what became of it, else by its own name. */
function thing(n: NebulaText, locale: string, item: Item): Row {
  const { mineral, figures } = factsOf(item.object_type, item.object_data, locale);
  // In a vehicle or on a shelf nothing is abandoned: only a theft is worth a word here.
  const stolen = crateStory(item.object_data, true).events.some((e) => e.what === 'stolen');
  const said = mineral ? `${typeText(n, item.object_type)} · ${mineralText(n, mineral)}` : null;
  return {
    key: item.object_uuid,
    item,
    name: said ?? itemLabel(item),
    detail: stolen ? (
      <span className="text-amber-400">{n('crate.stolen')}</span>
    ) : said ? (
      figures[0]?.value
    ) : (
      typeText(n, item.object_type)
    ),
  };
}

const slotOf = (item: Item) => {
  const slot = item.object_data.slot_id;
  return typeof slot === 'string' ? slot : '';
};

/** The places for parts of a vehicle, in its order, with what is fitted in each. */
function fitted(n: NebulaText, locale: string, vehicle: Item, parts: Item[]): Row[] {
  const slots = vehicle.object_data.components;
  const known = slots && typeof slots === 'object' ? Object.keys(slots) : [];
  return [...new Set([...known, ...parts.map(slotOf)])].map((slot) => {
    const part = parts.find((p) => slotOf(p) === slot);
    const charge = part && factsOf(part.object_type, part.object_data, locale).figures[0]?.value;
    return {
      key: slot,
      ...(part ? { item: part } : {}),
      name: part ? partText(n, part.object_data.scenename) : n('object.empty'),
      detail: [charge, slotText(n, slot)].filter(Boolean).join(' · '),
    };
  });
}

function Rows({ title, rows, left = 0 }: { title: string; rows: Row[]; left?: number }) {
  const { n } = useNebulaText();
  return (
    <>
      <h3 className="font-medium">{title}</h3>
      <ul className="flex flex-col gap-1">
        {rows.map(({ key, item, name, detail }) => (
          <li key={key} className="flex justify-between gap-3">
            {item ? (
              <Link to="/items/$uuid" params={{ uuid: item.object_uuid }} className={LINK}>
                {name}
              </Link>
            ) : (
              <span className="text-fg-3">{name}</span>
            )}
            <span className="shrink-0 text-xs text-fg-3">{detail}</span>
          </li>
        ))}
        {left > 0 && <li className="text-xs text-fg-3">{n('desk.later', { count: left })}</li>}
      </ul>
    </>
  );
}

/** What a thing is in, and what is in it; a vehicle's parts apart from its load. */
export function ObjectContents({ item, holder }: ObjectContentsProps) {
  const { n, locale } = useNebulaText();
  const vehicle = item.object_type === 'vehicle';
  const { data } = useItemsPage({ parentId: item.object_uuid }, 1, vehicle ? ABOARD : SHOWN);
  const inside = data?.items ?? [];
  // Drawn with its parts in place, when the panel has a drawing of it; else they are listed.
  const drawn = vehicle && !!schematicFor(item.object_data.scenename)?.bays.length;
  const parts = vehicle && !drawn ? fitted(n, locale, item, inside.filter(slotOf)) : [];
  const load = vehicle ? inside.filter((i) => !slotOf(i)) : inside;
  const total = (data?.total ?? 0) - (inside.length - load.length);
  if (!holder && !data?.total && !parts.length && !drawn) return null;
  return (
    <section className="flex flex-col gap-1.5 text-sm">
      {holder && (
        <p className="text-fg-2">
          {n('object.in')}{' '}
          <Link to="/items/$uuid" params={{ uuid: holder.object_uuid }} className={LINK}>
            {itemLabel(holder)}
          </Link>
        </p>
      )}
      {drawn && <VehicleDrawing item={item} />}
      {parts.length > 0 && <Rows title={n('object.parts')} rows={parts} />}
      {vehicle && data && !total && <p className="text-fg-2">{n('object.unloaded')}</p>}
      {total > 0 && (
        <Rows
          title={n(vehicle ? 'object.load' : 'object.inside', { count: total })}
          rows={load.slice(0, SHOWN).map((i) => thing(n, locale, i))}
          left={total - Math.min(load.length, SHOWN)}
        />
      )}
    </section>
  );
}
