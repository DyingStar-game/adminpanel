import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { socialIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderNebula, world } from '~/test/render';
import { mark } from '~/test/fixtures';
import { useView } from '~/stores/view';
import { CaseSheet } from './CaseSheet';

it('has a person judged from their past and each report, at one’s own level', async () => {
  const { social } = useInProcessBff();
  renderNebula(<CaseSheet id={socialIds.griefer} world={world()} />, {
    permissions: ['social.moderate'],
  });
  expect(await screen.findByText('Reported 2 times.')).toBeInTheDocument();
  expect(await screen.findByRole('region', { name: 'Their past' })).toHaveTextContent('-27');
  expect(screen.getByText('Blew up my truck at the spawn.')).toBeInTheDocument();
  // The one raised to the admins is read, not handled.
  const [mine, theirs] = screen
    .getAllByRole('checkbox')
    .sort((a, b) => +a.matches(':disabled') - +b.matches(':disabled'));
  expect(mine).toBeChecked();
  expect(theirs).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: 'Take in hand' }));
  await userEvent.click(screen.getByRole('button', { name: 'Take in hand' }));
  expect(await screen.findByRole('button', { name: 'Dismiss' })).toBeInTheDocument();
  expect(social.writes.map((w) => w.call)).toEqual(['PATCH /reports/1']);
});

it('leads to where the player is, and to a sanction', async () => {
  useInProcessBff();
  const there = world({ marks: [mark({ id: socialIds.griefer, kind: 'player' })] });
  renderNebula(<CaseSheet id={socialIds.griefer} world={there} />, {
    permissions: ['social.moderate'],
  });
  await userEvent.click(await screen.findByRole('button', { name: 'See on the map' }));
  expect(useView.getState()).toMatchObject({
    subject: 'players',
    target: { markId: socialIds.griefer },
  });
  await userEvent.click(screen.getByRole('button', { name: 'Sanction' }));
  expect(await screen.findByRole('dialog')).toHaveTextContent('griefer42');
});
