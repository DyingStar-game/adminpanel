import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createUniversesimulatorDataset, simulationIds as ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { VillagePost } from './VillagePost';

const { notables, posts } = createUniversesimulatorDataset();
const [elder, adult] = notables;
const [mayor, merchant] = posts;
if (!elder || !adult || !mayor || !merchant) throw new Error('The fixtures have a village life');

it('gives the post to someone else in two clicks', async () => {
  const { universesimulator } = useInProcessBff();
  renderNebula(<VillagePost post={mayor} years={3} holder={elder} candidates={[elder, adult]} />);
  await userEvent.click(await screen.findByRole('combobox', { name: 'Name: Mayor' }));
  await userEvent.click(await screen.findByRole('option', { name: /^30 years old/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Name' }));
  expect(universesimulator.writes).toHaveLength(0);
  await userEvent.click(screen.getByRole('button', { name: 'Name' }));
  await expect
    .poll(() => universesimulator.data.posts.find((p) => p.post === 'mayor')?.holder)
    .toBe(ids.adult);
});

it('says a post is vacant, and offers nothing to who may not name', async () => {
  renderNebula(<VillagePost post={merchant} years={3} holder={undefined} candidates={[]} />);
  expect(await screen.findByText(/^Nobody/)).toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});
