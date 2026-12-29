import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useItemActions } from '@/stores/itemActions';
import { body, mark } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { ObjectSheet } from './ObjectSheet';

const depot = mark({ id: 'd', kind: 'depot', objectType: 'cargo_depot', name: 'North' });

it('opens the dialogs of the panel on the object', async () => {
  renderNebula(<ObjectSheet mark={depot} where="Day" body={body()} />, {
    permissions: ['persistence.read', 'persistence.write', 'persistence.delete'],
  });
  expect(await screen.findByRole('link', { name: 'Move or place next to it' })).toHaveAttribute(
    'href',
    expect.stringContaining('/map/planet'),
  );
  const before = JSON.stringify(useItemActions.getState());
  await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
  expect(JSON.stringify(useItemActions.getState())).not.toBe(before);
});

it('changes nothing without the right to', async () => {
  renderNebula(<ObjectSheet mark={depot} where="Day" body={body()} />, {
    permissions: ['persistence.read'],
  });
  expect(await screen.findByRole('link', { name: 'Its page' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Change|Duplicate|Delete/ })).toBeNull();
});
