import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Ring } from './Ring';

describe('Ring', () => {
  it('reports its progress to screen readers and shows its middle', () => {
    render(<Ring value={1570.4} max={2500} label="Calories"><b>930</b><small>kcal left</small></Ring>);
    const bar = screen.getByRole('progressbar', { name: 'Calories' });
    expect(bar).toHaveAttribute('aria-valuenow', '1570');
    expect(bar).toHaveAttribute('aria-valuemax', '2500');
    expect(screen.getByText('kcal left')).toBeInTheDocument();
  });

  it('stays full when over the target and empty with no target', () => {
    const { container, rerender } = render(<Ring value={3000} max={2500} label="Calories">x</Ring>);
    const full = container.querySelector('.ring-value')!.getAttribute('stroke-dasharray')!.split(' ');
    expect(full[0]).toBe(full[1]);
    rerender(<Ring value={100} max={0} label="Calories">x</Ring>);
    expect(container.querySelector('.ring-value')).toBeNull();
  });
});
