import { expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { simulationIds as ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { village } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { LifeSheet } from './LifeSheet';

it('tells who comes and goes, how they live, and goes back', async () => {
  useInProcessBff();
  const back = vi.fn();
  renderNebula(<LifeSheet village={village(ids.c0001)} onBack={back} />);
  expect(await screen.findByText('6 more people in 2 days.')).toBeInTheDocument();
  expect(screen.getByText(/does 80% of its work/)).toHaveTextContent('12,500 credits');
  expect(screen.getByText('Mayor · strength of character 90%')).toBeInTheDocument();
  // Who may only look is offered nothing to change.
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Back to the village' }));
  expect(back).toHaveBeenCalled();
});

it('says when nothing is known yet', async () => {
  useInProcessBff();
  renderNebula(<LifeSheet village={village(ids.m0002)} onBack={vi.fn()} />);
  expect(await screen.findByText(/Nothing counted here yet/)).toBeInTheDocument();
});
