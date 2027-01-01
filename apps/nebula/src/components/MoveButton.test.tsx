import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { MoveButton } from './MoveButton';

it('starts moving whoever it is, for who may write', async () => {
  useInProcessBff();
  renderNebula(<MoveButton kind="npc" id="n1" name="Adele" />, {
    permissions: ['persistence.write'],
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Move' }));
  expect(useView.getState().placing).toMatchObject({
    act: 'move',
    of: { kind: 'npc', id: 'n1' },
    name: 'Adele',
  });
});
