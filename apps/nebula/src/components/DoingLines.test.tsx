import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ids, simulationIds, socialIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { DoingLines } from './DoingLines';

it('says who, where, what is left to do, and leads to it', async () => {
  const { universesimulator } = useInProcessBff();
  const villages = new Map([[simulationIds.m0002, 'M0002']]);
  renderNebula(
    <DoingLines doings={universesimulator.data.doings} currency="credits" villages={villages} />,
    { permissions: ['simulation.view', 'social.moderate'] },
  );
  expect(await screen.findByText(/^Sale · 50 .*Water/)).toBeInTheDocument();
  expect(screen.getByText('paid 120 credits')).toBeInTheDocument();
  expect(screen.getByText('10 too many, not bought')).toBeInTheDocument();
  expect(screen.getByText('Damage · Truck')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'See where' }));
  expect(useView.getState()).toMatchObject({
    selection: { kind: 'object', id: ids.vehicle },
    target: { metresPerPixel: 0.3 },
  });
  await userEvent.click(
    (await screen.findAllByRole('button', { name: 'griefer42' }))[0] as HTMLElement,
  );
  expect(useView.getState().selection).toEqual({ kind: 'player', id: socialIds.griefer });
  await userEvent.click(screen.getAllByRole('button', { name: 'M0002' })[0] as HTMLElement);
  expect(useView.getState().selection?.kind).toBe('village');
});
