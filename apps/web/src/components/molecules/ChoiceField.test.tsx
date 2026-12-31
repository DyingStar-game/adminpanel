import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ChoiceField } from './ChoiceField';

const options = [
  { value: 'truck', label: 'Truck' },
  { value: 'crate', label: 'Crate' },
];

describe('ChoiceField', () => {
  it('adds an option and removes a chosen one', async () => {
    const onChange = vi.fn();
    render(
      <ChoiceField id="c" label="Values" value={['truck']} options={options} onChange={onChange} />,
    );
    expect(screen.queryByRole('textbox')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Crate', pressed: false }));
    expect(onChange).toHaveBeenLastCalledWith(['truck', 'crate']);
    await userEvent.click(screen.getByRole('button', { name: 'Truck', pressed: true }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it('takes a typed value when it may be free, without sending the form', async () => {
    const onChange = vi.fn();
    const onSubmit = vi.fn();
    render(
      <form onSubmit={onSubmit}>
        <ChoiceField id="c" label="Values" value={[]} options={options} onChange={onChange} free />
      </form>,
    );
    await userEvent.type(screen.getByRole('textbox', { name: 'Values' }), 'rover{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(['rover']);
    await userEvent.type(screen.getByRole('textbox', { name: 'Values' }), 'cra');
    await userEvent.click(screen.getByRole('button', { name: 'Crate' }));
    expect(onChange).toHaveBeenLastCalledWith(['crate']);
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('searches a long list', async () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ value: `v${i}`, label: `Village ${i}` }));
    render(<ChoiceField id="c" label="Places" value={[]} options={many} onChange={vi.fn()} />);
    expect(screen.getAllByRole('button')).toHaveLength(12);
    await userEvent.type(screen.getByRole('textbox', { name: 'Places' }), 'village 29');
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });
});
