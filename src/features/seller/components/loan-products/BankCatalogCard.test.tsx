import type { PermissionKey } from '@/features/auth/permissions';
import type { CatalogProduct } from '@/types/loan-catalog';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BankCatalogCard } from './BankCatalogCard';

// Edit requires `products.write` and an editable status; Archive requires `products.approve`.
const granted = vi.hoisted(() => new Set<PermissionKey>());
vi.mock('@/features/auth/hooks/usePermission', () => ({
  usePermission: (key: PermissionKey) => granted.has(key),
}));
vi.mock('./EditLoanProductModal', () => ({ EditLoanProductModal: () => null }));
vi.mock('./DeleteLoanProductModal', () => ({ DeleteLoanProductModal: () => null }));
vi.mock('../product-approvals/ReviewProductModal', () => ({ ReviewProductModal: () => null }));

const setPermissions = (...keys: PermissionKey[]) => {
  granted.clear();
  keys.forEach((key) => granted.add(key));
};

const product = (status: string): CatalogProduct =>
  ({ name: 'LP-1', product_name: 'Teff Loan', status }) as CatalogProduct;

describe('BankCatalogCard Edit button (A2C-603)', () => {
  it.each(['Pending Approval', 'Rejected'])('offers Edit on a %s product to a Bank Admin', (status) => {
    setPermissions('products.write', 'products.approve');
    render(<BankCatalogCard product={product(status)} />);

    expect(screen.getByRole('button', { name: 'Edit Teff Loan' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'View Teff Loan' })).not.toBeInTheDocument();
  });

  it.each(['Active', 'Archived'])('offers only View on a %s product, even to a Bank Admin', (status) => {
    setPermissions('products.write', 'products.approve');
    render(<BankCatalogCard product={product(status)} />);

    expect(screen.queryByRole('button', { name: 'Edit Teff Loan' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View Teff Loan' })).toBeInTheDocument();
  });

  it('offers Edit on a Pending Approval product to a Bank Agent too', () => {
    setPermissions('products.write');
    render(<BankCatalogCard product={product('Pending Approval')} />);

    expect(screen.getByRole('button', { name: 'Edit Teff Loan' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Archive Teff Loan' })).not.toBeInTheDocument();
  });

  it.each(['Pending Approval', 'Rejected'])('offers only View on a %s product without write permission', (status) => {
    setPermissions();
    render(<BankCatalogCard product={product(status)} />);

    expect(screen.queryByRole('button', { name: 'Edit Teff Loan' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View Teff Loan' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Archive Teff Loan' })).not.toBeInTheDocument();
  });
});
