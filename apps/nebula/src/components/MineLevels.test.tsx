import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '~/i18n';
import { useView } from '~/stores/view';
import { MineLevels } from './MineLevels';

it('picks one level of the mine, or all of them again', async () => {
  render(<MineLevels depths={[40, 120]} />);
  await userEvent.click(screen.getByRole('button', { name: /2 · 120 m/ }));
  expect(useView.getState().floor).toBe(1);
  await userEvent.click(screen.getByRole('button', { name: /all|tous/i }));
  expect(useView.getState().floor).toBeNull();
});
