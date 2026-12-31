import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LawStateBadge } from './LawStateBadge';

it('says where a law stands', () => {
  const law = {
    startsAt: '2020-01-01T00:00:00.000Z',
    endsAt: null,
    enforced: true,
    repealedBy: null,
  };
  const { rerender } = render(<LawStateBadge law={law} />);
  expect(screen.getByText('In force')).toBeInTheDocument();
  rerender(<LawStateBadge law={{ ...law, enforced: false }} />);
  expect(screen.getByText('On trial')).toBeInTheDocument();
  rerender(<LawStateBadge law={{ ...law, startsAt: '2999-01-01T00:00:00.000Z' }} />);
  expect(screen.getByText('Announced')).toBeInTheDocument();
  rerender(<LawStateBadge law={{ ...law, endsAt: '2021-01-01T00:00:00.000Z' }} />);
  expect(screen.getByText('Over')).toBeInTheDocument();
  rerender(<LawStateBadge law={{ ...law, endsAt: '2021-01-01T00:00:00.000Z', repealedBy: 'x' }} />);
  expect(screen.getByText('Repealed')).toBeInTheDocument();
});
