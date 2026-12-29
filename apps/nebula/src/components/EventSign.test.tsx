import { expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { FAMILIES, FAMILY_SIGNS } from '~/lib/events';
import { EventSign } from './EventSign';

it('draws each family with the sign of the map, left to the words beside it', () => {
  for (const family of FAMILIES) {
    const { container, unmount } = render(<EventSign family={family} />);
    expect(container.querySelector('path')).toHaveAttribute('d', FAMILY_SIGNS[family].path);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    unmount();
  }
});
