import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { server } from '@/test/server';
import { network, stock, village } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { ManyThresholds } from './ManyThresholds';

it('sets a good in the chosen villages, once the effect was told', async () => {
  const sent: unknown[] = [];
  server.use(
    http.put('*/api/simulation/village-policies/many', async ({ request }) => {
      sent.push(await request.json());
      return HttpResponse.json({ changed: 2 });
    }),
  );
  const onClose = vi.fn();
  const water = stock({ resourceId: 'water', minThreshold: 10, targetLevel: 40 });
  const net = network({ villages: [village('A', [water]), village('B', [water]), village('C')] });
  const resource = { id: 'water', label: 'Water', unit: 'L' };
  renderNebula(<ManyThresholds resource={resource} network={net} onClose={onClose} />);
  expect(await screen.findAllByText('10 → 40')).toHaveLength(2);
  await userEvent.click(screen.getByRole('checkbox', { name: /^A/ }));
  await userEvent.click(screen.getByRole('checkbox', { name: /^C/ }));
  await userEvent.type(screen.getByRole('textbox', { name: 'Lowest stock' }), '50');
  await userEvent.type(screen.getByRole('textbox', { name: 'Refilled up to' }), '20');
  expect(screen.getByText(/at least up to the lowest/)).toBeInTheDocument();
  await userEvent.type(screen.getByRole('textbox', { name: 'Refilled up to' }), '0');
  await userEvent.click(screen.getByRole('button', { name: 'Set 2 villages' }));
  expect(screen.getByText(/Water: 50 L at least, refilled to 200 L, in 2 villages/)).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Yes, set them' }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(sent).toEqual([
    { villageIds: ['A', 'C'], resourceId: 'water', minThreshold: 50, targetLevel: 200 },
  ]);
});
