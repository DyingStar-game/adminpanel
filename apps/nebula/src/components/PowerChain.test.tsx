import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { PowerChain } from './PowerChain';

it('climbs to a power, on the political map', async () => {
  renderNebula(
    <PowerChain
      label="Governed by"
      chain={[
        { id: 'c', name: 'M0001', level: 'commune', parentId: 'f' },
        { id: 'f', name: 'ARES', level: 'federation', parentId: null },
      ]}
    />,
    { view: { subject: 'economy' } },
  );
  await userEvent.click(await screen.findByRole('button', { name: /ARES\s*Federation/ }));
  expect(useView.getState()).toMatchObject({
    subject: 'territory',
    selection: { kind: 'power', id: 'f' },
    target: { markId: 'f' },
  });
});
