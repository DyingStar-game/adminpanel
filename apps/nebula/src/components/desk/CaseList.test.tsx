import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { socialIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { useView } from '~/stores/view';
import { CaseList } from './CaseList';

it('has one line for a person, however many times they are reported', async () => {
  useInProcessBff();
  renderNebula(<CaseList />, { permissions: ['social.moderate'] });
  await userEvent.click(await screen.findByRole('button', { name: /griefer42.*2 reports/ }));
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
  expect(useView.getState().selection).toEqual({ kind: 'report', id: socialIds.griefer });
});
