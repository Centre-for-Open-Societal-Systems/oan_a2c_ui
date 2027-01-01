import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BankHeaderCard } from './BankHeaderCard';

// The longest legal entity name the API accepts (140 characters), with no spaces to wrap at.
const LONG_NAME = 'A'.repeat(140);

vi.mock('@/features/auth/store/authSlice', () => ({
  selectBankName: () => LONG_NAME,
  selectBankStatus: () => 'Active',
  selectAuthStatus: () => 'succeeded',
  selectPermissions: () => ['A2C Loan Product:create'],
  selectLoginKey: () => 'partner',
}));
vi.mock('@/store/hooks', () => ({ useAppSelector: (selector: () => unknown) => selector() }));
vi.mock('./AddLoanProductModal', () => ({ AddLoanProductModal: () => null }));

describe('BankHeaderCard with a very long bank name (A2C-596)', () => {
  it('keeps the name on one line and offers the full name on hover instead of stretching the page', () => {
    render(<BankHeaderCard />);

    const heading = screen.getByRole('heading', { name: LONG_NAME });
    expect(heading).toHaveClass('truncate');
    expect(heading).toHaveAttribute('title', LONG_NAME);
    expect(heading.parentElement).toHaveClass('min-w-0');
  });
});
