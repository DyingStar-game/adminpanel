import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { organisationIds as ids } from '@dyingstar-admin/testing';
import { usePoliticalEntity } from '@/hooks/useOrganisations';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { PowerMembers } from './PowerMembers';

function Of({ id }: { id: string }) {
  const { data } = usePoliticalEntity(id);
  return data ? <PowerMembers entity={data} /> : null;
}

it('leads to who runs a power', async () => {
  useInProcessBff();
  renderNebula(<Of id={ids.country} />, { permissions: ['social.moderate'] });
  expect(await screen.findByText('Head of State')).toBeInTheDocument();
  const [first] = screen.getAllByRole('button');
  if (first) await userEvent.click(first);
  expect(useView.getState().selection?.kind).toBe('player');
});
