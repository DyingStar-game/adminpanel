import { expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { EVENT_KINDS, EVENT_SIGNS } from '~/lib/events';
import { EventSign } from './EventSign';

it('draws each kind with the sign of the map, left to the words beside it', () => {
  for (const kind of EVENT_KINDS) {
    const { container, unmount } = render(<EventSign kind={kind} />);
    expect(container.querySelector('path')).toHaveAttribute('d', EVENT_SIGNS[kind].path);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    unmount();
  }
});
