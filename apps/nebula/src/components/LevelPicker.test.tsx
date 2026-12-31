import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { POLITICAL_LEVELS } from '@/lib/organisations';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { LevelPicker } from './LevelPicker';

it('offers every level there is, and the zoom by default', async () => {
  renderNebula(<LevelPicker levels={POLITICAL_LEVELS} />);
  expect(await screen.findByRole('button', { name: 'By zoom' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(screen.getAllByRole('button')).toHaveLength(7);
  await userEvent.click(screen.getByRole('button', { name: 'Region' }));
  expect(useView.getState().level).toBe('region');
});
