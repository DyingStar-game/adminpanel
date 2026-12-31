import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { organisationIds as ids } from '@dyingstar-admin/testing';
import { usePoliticalEntity } from '@/hooks/useOrganisations';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { PowerActions } from './PowerActions';

function Of({ id }: { id: string }) {
  const { data } = usePoliticalEntity(id);
  return data ? <PowerActions entity={data} /> : null;
}

it.each([
  ['Edit', 'dialog'],
  ['Attach', 'dialog'],
  ['Transfer', 'dialog'],
  // For good: it warns.
  ['Disband', 'alertdialog'],
])('opens what %s will change', async (name, role) => {
  useInProcessBff();
  renderNebula(<Of id={ids.commune} />, {
    permissions: ['social.moderate', 'social.politicsWrite'],
  });
  await userEvent.click(await screen.findByRole('button', { name: new RegExp(`^${name}`) }));
  expect(await screen.findByRole(role)).toBeInTheDocument();
});
