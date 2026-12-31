import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { organisationIds as ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { CorporationsPanel } from './CorporationsPanel';

it('finds a corporation and opens it', async () => {
  useInProcessBff();
  renderNebula(<CorporationsPanel />, { permissions: ['social.moderate'] });
  expect(await screen.findAllByRole('listitem')).toHaveLength(2);
  await userEvent.type(screen.getByRole('searchbox'), 'logis');
  await expect.poll(() => screen.getAllByRole('listitem').length).toBe(1);
  await userEvent.click(screen.getByRole('button', { name: /DCM Logistics/ }));
  expect(useView.getState().selection).toEqual({ kind: 'corporation', id: ids.logistics });
  expect(screen.queryByRole('button', { name: /^Create/ })).not.toBeInTheDocument();
});

it('lets who may create one', async () => {
  useInProcessBff();
  renderNebula(<CorporationsPanel />, {
    permissions: ['social.moderate', 'social.corporationWrite'],
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Create a corporation' }));
  expect(await screen.findByRole('dialog')).toBeInTheDocument();
});
