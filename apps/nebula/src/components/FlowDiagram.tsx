import { formatQuantity } from '@/lib/simulation';
import { useNebulaText } from '~/i18n';
import { GROUND, OTHERS, type Flow, type FlowNode, type FlowState } from '~/lib/chain';
import { INK } from '~/map/palette';

const WIDTH = 550;
const HEIGHT = 190;
const GAP = 14;
const BAR = 6;
/** Left edge of the three columns of bars; names go on their outer side. */
const X = [136, 272, 408] as const;
/** A thread stays visible beside a river. */
const THINNEST = 1.5;
const STATE_COLORS: Record<FlowState, string> = { offered: INK.waiting, held: INK.faint };

interface Slot {
  id: string;
  y: number;
  height: number;
}

/** Bars of a column, one under the other, centred. */
function stack(nodes: readonly { id: string; value: number }[], scale: number): Map<string, Slot> {
  const heights = nodes.map((n) => Math.max(THINNEST, n.value * scale));
  const used = heights.reduce((sum, h) => sum + h, 0) + GAP * (nodes.length - 1);
  let y = (HEIGHT - used) / 2;
  return new Map(
    nodes.map((node, i) => {
      const slot = { id: node.id, y, height: heights[i] ?? 0 };
      y += slot.height + GAP;
      return [node.id, slot];
    }),
  );
}

/** What is ordered of a resource, from the ground to the villages: the width says how much. */
export function FlowDiagram({
  flow,
  nameOf,
  onPick,
}: {
  flow: Flow;
  nameOf: (villageId: string) => string;
  onPick: (villageId: string) => void;
}) {
  const { n, locale } = useNebulaText();
  const rows = Math.max(flow.from.length, flow.states.length, flow.to.length);
  const scale = (HEIGHT - GAP * (rows - 1)) / flow.total;
  const columns = [stack(flow.from, scale), stack(flow.states, scale), stack(flow.to, scale)];
  const label = (node: FlowNode) =>
    node.id === GROUND
      ? n('chain.ground')
      : node.id === OTHERS
        ? n('chain.others', { count: node.places })
        : nameOf(node.id);
  const amount = (value: number) => formatQuantity(value, locale);
  const nodeName = new Map([...flow.from, ...flow.to].map((node) => [node.id, label(node)]));

  // Each link takes its share of the bar at both ends, in the order drawn.
  const taken = new Map<string, number>();
  const take = (side: 'out' | 'in', column: number, id: string, size: number) => {
    const key = `${side}/${column}/${id}`;
    const start = (columns[column]?.get(id)?.y ?? 0) + (taken.get(key) ?? 0);
    taken.set(key, (taken.get(key) ?? 0) + size);
    return start + size / 2;
  };
  const links = [
    ...flow.left.map((l) => ({ ...l, a: l.from, b: l.state, column: 0 as const })),
    ...flow.right.map((l) => ({ ...l, a: l.state, b: l.to, column: 1 as const })),
  ].map((link) => {
    const size = Math.max(THINNEST, link.value * scale);
    const x1 = X[link.column] + BAR;
    const x2 = X[link.column === 0 ? 1 : 2];
    const y1 = take('out', link.column, link.a, size);
    const y2 = take('in', link.column + 1, link.b, size);
    const middle = (x1 + x2) / 2;
    const ends = link.column === 0 ? link.a : link.b;
    return {
      key: `${link.column}/${link.a}/${link.b}`,
      path: `M${x1},${y1} C${middle},${y1} ${middle},${y2} ${x2},${y2}`,
      size,
      color: STATE_COLORS[link.state],
      title: `${nodeName.get(ends)}: ${amount(link.value)}, ${n(`chain.${link.state}`)}`,
    };
  });

  const name = (node: FlowNode, side: 'left' | 'right') => {
    const slot = columns[side === 'left' ? 0 : 2]?.get(node.id);
    if (!slot) return null;
    const x = side === 'left' ? X[0] - 8 : X[2] + BAR + 8;
    const { villageId } = node;
    return (
      <text
        key={node.id}
        x={x}
        y={slot.y + slot.height / 2}
        textAnchor={side === 'left' ? 'end' : 'start'}
        dominantBaseline="central"
        className={
          villageId
            ? 'cursor-pointer fill-foreground text-xs hover:underline'
            : 'fill-foreground text-xs'
        }
        {...(villageId ? { onClick: () => onPick(villageId) } : {})}
      >
        {label(node)}
        <tspan className="fill-fg-3">{`  ${amount(node.value)}`}</tspan>
      </text>
    );
  };

  return (
    <svg
      viewBox={`0 -16 ${WIDTH} ${HEIGHT + 24}`}
      role="img"
      aria-label={n('chain.flow')}
      className="w-full"
    >
      {links.map((link) => (
        <path
          key={link.key}
          d={link.path}
          fill="none"
          stroke={link.color}
          strokeWidth={link.size}
          className="opacity-35 hover:opacity-70"
        >
          <title>{link.title}</title>
        </path>
      ))}
      {columns.map((column, i) =>
        [...column.values()].map((slot) => (
          <rect
            key={`${i}/${slot.id}`}
            x={X[i]}
            y={slot.y}
            width={BAR}
            height={slot.height}
            rx={Math.min(2, slot.height / 2)}
            fill={i === 1 ? STATE_COLORS[slot.id as FlowState] : INK.soft}
          />
        )),
      )}
      {flow.from.map((node) => name(node, 'left'))}
      {flow.to.map((node) => name(node, 'right'))}
      {flow.states.map((state) => (
        <text
          key={state.id}
          x={X[1] + BAR / 2}
          y={(columns[1]?.get(state.id)?.y ?? 0) - 6}
          textAnchor="middle"
          className="fill-foreground text-xs"
        >
          {n(`chain.${state.id}`)}
        </text>
      ))}
    </svg>
  );
}
