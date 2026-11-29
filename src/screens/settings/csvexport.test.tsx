import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { db } from '../../data/db';
import { deleteAllData } from '../../data/repo';
import { CsvExport } from './CsvExport';

beforeEach(async () => {
  await deleteAllData();
  URL.createObjectURL = vi.fn(() => 'blob:test');
  URL.revokeObjectURL = vi.fn();
});

describe('CSV export in Settings', () => {
  it('prepares a weight CSV with a download link', async () => {
    await db.weight.bulkAdd([{ day: '2026-07-01', kg: 80, at: 1 }, { day: '2026-07-02', kg: 79.8, at: 2 }]);
    const user = userEvent.setup();
    render(<CsvExport />);
    await user.selectOptions(screen.getByLabelText('What to export'), 'weight');
    await user.click(screen.getByRole('button', { name: 'Prepare CSV' }));
    expect(await screen.findByText('2 rows ready')).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /Download bbr-weight-.*\.csv/ });
    expect(link).toHaveAttribute('href', 'blob:test');
  });
});
