import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { socialIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderNebula, world } from '~/test/render';
import { useView } from '~/stores/view';
import { CaseSheet } from './CaseSheet';

it('leads to the next one when this one is handled', async () => {
  useInProcessBff();
  renderNebula(<CaseSheet id="someone" world={world()} />, { permissions: ['social.moderate'] });
  expect(await screen.findByText('Next: griefer42.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Next one' }));
  expect(useView.getState().selection).toEqual({ kind: 'report', id: socialIds.griefer });
});
