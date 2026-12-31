import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderNebula } from '~/test/render';
import { AgeBar } from './AgeBar';

it('has the three ages, in figures too', async () => {
  renderNebula(<AgeBar ages={{ children: 60, adults: 1200, elders: 40 }} />);
  expect(await screen.findByText('1,200')).toBeInTheDocument();
  expect(screen.getAllByRole('listitem').map((i) => i.textContent)).toEqual([
    'children60',
    'adults1,200',
    'elders40',
  ]);
});
