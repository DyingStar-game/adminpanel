import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { body } from '~/test/fixtures';
import { renderNebula, world } from '~/test/render';
import { TopBar } from './TopBar';

it('says where one is, goes back to the system and to the panel', async () => {
  useInProcessBff();
  const star = body({ id: 'star', name: 'Tarsis', star: true });
  renderNebula(
    <TopBar
      body={body()}
      bodies={[star, body()]}
      world={world()}
      attention={[]}
      total={0}
      home={undefined}
    />,
    { view: { bodyId: 'planet' } },
  );
  expect(await screen.findByText('Sandbox')).toHaveAttribute('aria-current', 'location');
  expect(screen.getByRole('link', { name: 'Admin panel' })).toHaveAttribute('href', '/');
  await userEvent.click(screen.getByRole('button', { name: 'Tarsis' }));
  expect(useView.getState().bodyId).toBeNull();
});
