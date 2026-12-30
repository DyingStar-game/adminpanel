import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderNebula } from '~/test/render';
import { subjectOf } from '~/lib/subjects';
import { useView } from '~/stores/view';
import { MoreTools } from './MoreTools';

it('names what is out of the row, and opens it', async () => {
  const tools = subjectOf('economy').tools.filter((t) => t.aside);
  renderNebula(<MoreTools tools={tools} bodyId="planet" />);
  await userEvent.click(await screen.findByRole('button', { name: 'More' }));
  expect(screen.getByRole('link', { name: 'Stocks' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Treasury' }));
  expect(useView.getState().desk).toBe('treasury');
  expect(screen.queryByRole('link', { name: 'Stocks' })).not.toBeInTheDocument();
});
