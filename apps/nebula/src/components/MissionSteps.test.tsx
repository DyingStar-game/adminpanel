import { useState } from 'react';
import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { simulationIds as ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { newStep } from '~/lib/missionSteps';
import { mark } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { MissionSteps } from './MissionSteps';

const villages = [
  mark({ id: ids.m0002, name: 'M0002', kind: 'village' }),
  mark({ id: ids.f0001, name: 'F0001', kind: 'village' }),
];
function Steps() {
  const [steps, setSteps] = useState([newStep(1)]);
  return <MissionSteps steps={steps} villages={villages} onChange={setSteps} />;
}
const choose = async (name: string, option: string) => {
  await userEvent.click(screen.getByRole('combobox', { name }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};

it('asks what each style needs, and says what the village of departure has', async () => {
  useInProcessBff();
  renderNebula(<Steps />, { permissions: ['simulation.view'] });
  await screen.findByRole('group', { name: 'Step 1' });
  expect(screen.queryByRole('textbox', { name: 'How much' })).not.toBeInTheDocument();
  await choose('What to do', 'Carry a good from elsewhere');
  expect(screen.getByRole('textbox', { name: 'How much' })).toBeInTheDocument();
  await userEvent.type(screen.getByRole('combobox', { name: 'Village to leave from' }), 'M0002');
  await userEvent.click(screen.getByRole('combobox', { name: 'What' }));
  const [first] = await screen.findAllByRole('option');
  if (!first) throw new Error('a good to carry');
  await userEvent.click(first);
  expect(await screen.findByText(/M0002 has .* in stock/)).toBeInTheDocument();
});

it('goes up to five steps, and takes any back but the last one left', async () => {
  useInProcessBff();
  renderNebula(<Steps />, { permissions: ['simulation.view'] });
  const add = await screen.findByRole('button', { name: 'Add a step' });
  expect(screen.queryByRole('button', { name: /Remove/ })).not.toBeInTheDocument();
  for (let i = 0; i < 4; i += 1) await userEvent.click(add);
  expect(add).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Remove step 2' }));
  expect(screen.getAllByRole('group')).toHaveLength(4);
});
