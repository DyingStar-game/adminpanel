import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createSocialDataset } from '@dyingstar-admin/testing';
import type { ReportView } from '@dyingstar-admin/contracts/social';
import { server } from '@/test/server';
import { renderNebula } from '~/test/render';
import { CaseActions } from './CaseActions';

const model = createSocialDataset().reports[0] as ReportView;
const report = (id: number, status: ReportView['status'] = 'reviewing'): ReportView => ({
  ...model,
  id,
  status,
});

it('decides on several at once, with a note, and says which were refused', async () => {
  const asked: unknown[] = [];
  server.use(
    http.post('*/api/social/reports/actions', async ({ request }) => {
      asked.push(await request.json());
      return HttpResponse.json({ done: [1], failed: [{ id: 2, message: 'closed' }] });
    }),
  );
  renderNebula(<CaseActions reports={[report(1), report(2), report(3, 'open')]} name="Bob" />, {
    permissions: ['social.moderate'],
  });
  await userEvent.type(await screen.findByRole('textbox'), ' Seen ');
  expect(screen.getByRole('button', { name: 'Take in hand (1)' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Confirm (2)' }));
  expect(screen.getByText(/2 reports.*Bob loses reputation for each/)).toBeInTheDocument();
  expect(asked).toEqual([]);
  await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('1 report was refused');
  expect(asked).toEqual([{ ids: [1, 2], action: 'resolved', note: 'Seen' }]);
});

it('offers nothing without a report', () => {
  renderNebula(<CaseActions reports={[]} name="Bob" />, { permissions: ['social.moderate'] });
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
