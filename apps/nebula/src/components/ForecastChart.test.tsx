import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { forecastPoint as point } from '~/test/fixtures';
import { ForecastChart } from './ForecastChart';

const end = point(24, { fund: 2000 });
const better = point(24, { fund: 5000 });
const current = [point(0), end];
const tried = [point(0), better];
const props = {
  title: 'Fund',
  value: (p: { fund: number }) => p.fund,
  format: String,
  hour: null,
  onHour: () => {},
};

it('says the figure read, and what it would have been', () => {
  const { rerender, container } = render(
    <ForecastChart
      {...props}
      current={current}
      tried={null}
      read={{ current: end, tried: null }}
    />,
  );
  expect(screen.getByRole('img', { name: 'Fund: 2000' })).toBeInTheDocument();
  expect(container.querySelectorAll('path')).toHaveLength(1);
  rerender(
    <ForecastChart
      {...props}
      current={current}
      tried={tried}
      read={{ current: end, tried: better }}
    />,
  );
  expect(screen.getByRole('img', { name: 'Fund: 2000 → 5000' })).toBeInTheDocument();
  expect(container.querySelectorAll('path')).toHaveLength(2);
});

it('gives the hour under the pointer, and lets it go', () => {
  const onHour = vi.fn();
  render(
    <ForecastChart
      {...props}
      onHour={onHour}
      current={current}
      tried={null}
      read={{ current: end, tried: null }}
    />,
  );
  const chart = screen.getByRole('img');
  chart.getBoundingClientRect = () => ({ left: 0, width: 252 }) as DOMRect;
  fireEvent.pointerMove(chart, { clientX: 252 });
  expect(onHour).toHaveBeenLastCalledWith(24);
  fireEvent.pointerLeave(chart);
  expect(onHour).toHaveBeenLastCalledWith(null);
});
