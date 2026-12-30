import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { CrateFate } from './CrateFate';

it('says a crate was stolen, by whom and from whom', async () => {
  useInProcessBff();
  const content = {
    owner: 'Ada',
    stolen: { by: '5b1d3c1e-0000-4000-8000-0000000000b2', victim: '', at: 1_790_000_000 },
  };
  renderNebula(<CrateFate data={{ content }} kept={false} />);
  expect(await screen.findByText('Stolen')).toBeInTheDocument();
  expect(screen.getByRole('button')).toBeInTheDocument();
  expect(screen.getByText(/from a warehouse/)).toBeInTheDocument();
  expect(screen.getByText('Belongs to Ada.')).toBeInTheDocument();
});

it('takes no room for a crate nothing happened to', () => {
  useInProcessBff();
  renderNebula(<CrateFate data={{ content: {} }} kept={false} />);
  expect(screen.queryByRole('list')).toBeNull();
});
