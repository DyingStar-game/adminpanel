import { expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { NebulaMark } from './NebulaMark';

it('is an ornament, silent to screen readers', () => {
  const { container } = render(<NebulaMark />);
  expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
});
