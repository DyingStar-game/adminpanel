import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { Sheet } from './Sheet';

it('has a name, a sentence and figures, and closes', async () => {
  renderNebula(
    <Sheet
      kind="Village"
      title="M0001"
      sentence="It has what it needs."
      figures={[{ value: 250, label: 'people' }]}
      footer="Day"
    />,
    { view: { selection: { kind: 'village', id: 'a' } } },
  );
  expect(await screen.findByRole('region', { name: 'M0001' })).toHaveTextContent(
    'It has what it needs.',
  );
  expect(screen.getByRole('definition')).toHaveTextContent('250');
  await userEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(useView.getState().selection).toBeNull();
});
