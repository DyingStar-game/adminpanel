import { expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { buildFlow } from '~/lib/chain';
import { network } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { FlowDiagram } from './FlowDiagram';

it('names where goods leave from and who they are for; a village can be picked', async () => {
  const legs = [
    {
      resourceId: 'ore',
      fromVillageId: null,
      toVillageId: 'a',
      quantity: 300,
      status: 'published',
    },
    { resourceId: 'ore', fromVillageId: 'a', toVillageId: 'b', quantity: 100, status: 'held' },
  ];
  const onPick = vi.fn();
  renderNebula(
    <FlowDiagram
      flow={buildFlow(network({ activeLegs: legs as never }), 'ore')}
      nameOf={(id) => `Village ${id}`}
      onPick={onPick}
    />,
  );
  expect(await screen.findByText('From the ground')).toBeInTheDocument();
  expect(screen.getByText('offered as missions')).toBeInTheDocument();
  expect(screen.getByText('Village b: 100, not offered yet')).toBeInTheDocument();
  // What leaves the middle bar starts where what comes in ended: at its top.
  const ends = [...document.querySelectorAll('path')].map((path) => {
    const [from = '', , , to = ''] = (path.getAttribute('d') ?? '').split(' ');
    return [from, to].map((point) => Number(point.split(',')[1]));
  });
  const [offeredIn, , offeredOut] = ends;
  expect(offeredIn?.[1]).toBeCloseTo(offeredOut?.[0] ?? 0);
  await userEvent.click(screen.getByText('Village b'));
  expect(onPick).toHaveBeenCalledWith('b');
});
