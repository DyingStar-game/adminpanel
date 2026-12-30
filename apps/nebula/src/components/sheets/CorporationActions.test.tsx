import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { organisationIds as ids } from '@dyingstar-admin/testing';
import { useCorporation } from '@/hooks/useOrganisations';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { CorporationActions } from './CorporationActions';

function Of() {
  const { data } = useCorporation(ids.mining);
  return data ? <CorporationActions corporation={data} /> : null;
}

it.each([
  ['Edit', 'dialog'],
  ['Transfer', 'dialog'],
  // For good: it warns.
  ['Disband', 'alertdialog'],
])('opens what %s will change', async (name, role) => {
  useInProcessBff();
  renderNebula(<Of />, { permissions: ['social.moderate', 'social.corporationWrite'] });
  await userEvent.click(await screen.findByRole('button', { name }));
  expect(await screen.findByRole(role)).toHaveTextContent('Deep Core Mining');
});
