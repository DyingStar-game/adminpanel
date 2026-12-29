import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Panel } from './Panel';

it('is a named region over the map', () => {
  render(
    <Panel aria-label="Villages" className="left-5">
      list
    </Panel>,
  );
  expect(screen.getByRole('region', { name: 'Villages' })).toHaveClass('absolute', 'left-5');
});
