import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { body, mark } from '~/test/fixtures';
import { renderNebula, world } from '~/test/render';
import { UniversalSearch } from './UniversalSearch';

const search = (
  <UniversalSearch
    bodies={[body()]}
    world={world({ marks: [mark({ id: 'n', kind: 'npc', name: 'Adele Santoro' })] })}
  />
);

it('opens with /, and lands on who one looks for', async () => {
  const user = userEvent.setup();
  useInProcessBff();
  renderNebula(search, { view: { bodyId: 'planet' } });
  const field = await screen.findByRole('combobox');
  await user.keyboard('/');
  expect(field).toHaveFocus();
  await user.keyboard('santoro{Enter}');
  expect(useView.getState()).toMatchObject({
    subject: 'npcs',
    selection: { kind: 'npc', id: 'n' },
    target: { markId: 'n' },
  });
  expect(field).toHaveValue('');
});

it('finds the screens the account may open, and says when there is nothing', async () => {
  const user = userEvent.setup();
  useInProcessBff();
  const { router } = renderNebula(search, { permissions: ['simulation.view'] });
  await user.type(await screen.findByRole('combobox'), 'sanctions');
  expect(await screen.findByText('Nothing by that name.')).toBeInTheDocument();
  await user.clear(screen.getByRole('combobox'));
  await user.type(screen.getByRole('combobox'), 'prices');
  await user.click(await screen.findByRole('button', { name: /Prices/ }));
  expect(router.state.location.pathname).toBe('/simulation');
});

it('finds a corporation by name', async () => {
  const user = userEvent.setup();
  useInProcessBff();
  renderNebula(search, { permissions: ['social.moderate'], view: { bodyId: 'planet' } });
  await user.type(await screen.findByRole('combobox'), 'deep core');
  await user.click(await screen.findByRole('button', { name: /Deep Core Mining/ }));
  expect(useView.getState()).toMatchObject({
    subject: 'economy',
    selection: { kind: 'corporation' },
  });
});
