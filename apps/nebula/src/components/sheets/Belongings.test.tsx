import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { Belongings } from './Belongings';

const id = '0b1d0000-0000-4000-8000-000000000001';

it('counts unique goods by kind', async () => {
  const { inventory } = useInProcessBff();
  const crate = (n: number) => ({
    id: `0b1d0000-0000-4000-8000-00000000010${n}`,
    goodType: 'crate',
    status: 'stored' as const,
  });
  inventory.goods[id] = { stacks: [], instances: [crate(1), crate(2)], instancesTotal: 60 };
  renderNebula(<Belongings type="corporation" id={id} />);
  expect(await screen.findByText('Crate')).toBeInTheDocument();
  expect(screen.getByText('2')).toBeInTheDocument();
  expect(screen.getByText('58 more after these')).toBeInTheDocument();
});

it('says when nothing is owned', async () => {
  useInProcessBff();
  renderNebula(<Belongings type="player" id={id} />);
  expect(await screen.findByText(/Owns nothing/)).toBeInTheDocument();
});
