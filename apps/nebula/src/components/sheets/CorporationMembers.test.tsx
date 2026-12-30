import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { organisationIds as ids, socialIds } from '@dyingstar-admin/testing';
import { useCorporation } from '@/hooks/useOrganisations';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { CorporationMembers } from './CorporationMembers';

function Of({ managing }: { managing: boolean }) {
  const { data } = useCorporation(ids.mining);
  return data ? <CorporationMembers corporation={data} managing={managing} /> : null;
}

it('leads to its people, and changes nothing for who only looks', async () => {
  useInProcessBff();
  renderNebula(<Of managing={false} />, { permissions: ['social.moderate'] });
  await userEvent.click(await screen.findByRole('button', { name: 'griefer42' }));
  expect(useView.getState().selection?.kind).toBe('player');
  expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument();
});

it('changes ranks and removes, all but the CEO', async () => {
  const { social } = useInProcessBff();
  social.data.corporationMembers.push({
    corporationId: ids.mining,
    playerId: socialIds.reporter,
    rankId: 3,
    joinedAt: '2026-10-08T10:00:00.000Z',
  });
  renderNebula(<Of managing />, { permissions: ['social.moderate', 'social.corporationWrite'] });
  // Two members, one to remove.
  expect(await screen.findAllByRole('button', { name: 'Rank' })).toHaveLength(1);
  await userEvent.click(await screen.findByRole('button', { name: 'Remove' }));
  expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
});
