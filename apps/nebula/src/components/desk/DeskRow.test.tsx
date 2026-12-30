import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DeskRow } from './DeskRow';

it('says what waits, and which one is open', async () => {
  const onPick = vi.fn();
  render(<DeskRow title="griefer42" detail="Griefing" aside="2" picked onPick={onPick} />);
  const row = screen.getByRole('button', { name: /griefer42.*Griefing.*2/, pressed: true });
  await userEvent.click(row);
  expect(onPick).toHaveBeenCalledOnce();
});
