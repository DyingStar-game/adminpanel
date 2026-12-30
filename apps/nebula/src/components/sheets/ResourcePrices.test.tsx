import { expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { simulationIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { ResourcePrices } from './ResourcePrices';

const { water, f0001, m0002 } = simulationIds;

it('leads to where it is cheapest and where it is dearest', async () => {
  useInProcessBff();
  const pick = vi.fn();
  const names = new Map<string, string>([
    [f0001, 'F0001'],
    [m0002, 'M0002'],
  ]);
  renderNebula(
    <ResourcePrices
      resource={water}
      label="Water"
      nameOf={(id) => names.get(id) ?? 'elsewhere'}
      onPick={pick}
    />,
  );
  await userEvent.click(await screen.findByRole('button', { name: 'M0002' }));
  expect(pick).toHaveBeenCalledWith(m0002);
  expect(screen.getAllByRole('button')).toHaveLength(2);
});
