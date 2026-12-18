import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StudioLink } from './StudioLink';

describe('StudioLink', () => {
  it('opens the studio in a new tab, saying so', () => {
    render(
      <StudioLink
        href="http://npc-studio.test/#/npcs/a"
        label="Open in the studio"
        ariaLabel="Open Alain Deloin in the studio"
        newTab="opens in a new tab"
      />,
    );

    const link = screen.getByRole('link', {
      name: 'Open Alain Deloin in the studio (opens in a new tab)',
    });
    expect(link).toHaveAttribute('href', 'http://npc-studio.test/#/npcs/a');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noreferrer');
  });
});
