import { expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { createLawDataset } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { LawZoneMap } from './LawZoneMap';

it('names the zones of the village, and places one by a click', async () => {
  useInProcessBff();
  const onPlace = vi.fn();
  const { container } = renderWithProviders(
    <div style={{ width: 600, height: 400 }}>
      <LawZoneMap
        radiusM={1000}
        zones={createLawDataset().zones.items}
        draft={null}
        onPlace={onPlace}
      />
    </div>,
  );
  expect(await screen.findByText('Market square')).toBeInTheDocument();
  expect(screen.getByText('Depot')).toBeInTheDocument();
  fireEvent.click(container.querySelector('.leaflet-container') as Element);
  await vi.waitFor(() => expect(onPlace).toHaveBeenCalled());
});
