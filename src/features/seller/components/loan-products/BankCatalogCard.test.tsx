import type { CatalogProduct } from '@/types/loan-catalog';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BankCatalogCard } from './BankCatalogCard';

// Both roles follow the same status rule; the admin one also sees Archive.
const can = vi.hoisted(() => ({ isBankAdmin: true }));
vi.mock('@/features/auth/hooks/useCan', () => ({ useCan: () => can.isBankAdmin }));
vi.mock('./EditLoanProductModal', () => ({ EditLoanProductModal: () => null }));
vi.mock('./DeleteLoanProductModal', () => ({ DeleteLoanProductModal: () => null }));
vi.mock('../product-approvals/ReviewProductModal', () => ({ ReviewProductModal: () => null }));

const product = (status: string): CatalogProduct =>
  ({ name: 'LP-1', product_name: 'Teff Loan', status }) as CatalogProduct;

describe('BankCatalogCard Edit button (A2C-603)', () => {
  it.each(['Pending Approval', 'Rejected'])('offers Edit on a %s product to a Bank Admin', (status) => {
    can.isBankAdmin = true;
    render(<BankCatalogCard product={product(status)} />);

    expect(screen.getByRole('button', { name: 'Edit Teff Loan' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'View Teff Loan' })).not.toBeInTheDocument();
  });

  it.each(['Active', 'Archived'])('offers only View on a %s product, even to a Bank Admin', (status) => {
    can.isBankAdmin = true;
    render(<BankCatalogCard product={product(status)} />);

    expect(screen.queryByRole('button', { name: 'Edit Teff Loan' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View Teff Loan' })).toBeInTheDocument();
  });

  it('offers Edit on a Pending Approval product to a Bank Agent too', () => {
    can.isBankAdmin = false;
    render(<BankCatalogCard product={product('Pending Approval')} />);

    expect(screen.getByRole('button', { name: 'Edit Teff Loan' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Archive Teff Loan' })).not.toBeInTheDocument();
  });
});
