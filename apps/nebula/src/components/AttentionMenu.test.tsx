import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { simulationIds as ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { AttentionMenu } from './AttentionMenu';

it('is calm when nothing waits', async () => {
  renderNebula(<AttentionMenu attention={[]} total={0} home={undefined} />);
  await userEvent.click(await screen.findByRole('button', { name: 'To handle' }));
  expect(screen.getByText(/All is well/)).toBeInTheDocument();
});

it('leads to a shortage on the map, and closes', async () => {
  useInProcessBff();
  const attention = [
    { key: 's', kind: 'shortage' as const, count: 3, resourceId: ids.oreFer, villageIds: [] },
  ];
  renderNebula(<AttentionMenu attention={attention} total={1} home="planet" />);
  await userEvent.click(await screen.findByRole('button', { name: /To handle/ }));
  await userEvent.click(
    await screen.findByRole('button', { name: '3 villages short of Iron ore' }),
  );
  expect(useView.getState()).toMatchObject({
    bodyId: 'planet',
    subject: 'economy',
    resource: ids.oreFer,
  });
  expect(screen.queryByText(/short of/)).not.toBeInTheDocument();
});
