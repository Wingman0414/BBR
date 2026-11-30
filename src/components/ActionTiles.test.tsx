import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ActionTiles } from './ActionTiles';
import { PlusIcon, ScanIcon } from './Icons';

describe('ActionTiles', () => {
  it('shows a labelled row of shortcut links', () => {
    render(
      <MemoryRouter>
        <ActionTiles label="Fuel shortcuts" items={[{ to: '/fuel/add', label: 'Log food', Icon: PlusIcon }, { to: '/fuel/add?scan=1', label: 'Scan', Icon: ScanIcon }]} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('navigation', { name: 'Fuel shortcuts' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Scan' })).toHaveAttribute('href', '/fuel/add?scan=1');
  });
});
