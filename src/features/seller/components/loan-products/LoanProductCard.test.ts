import { describe, expect, it } from 'vitest';
import { canEditLoanProduct } from './LoanProductCard';

describe('LoanProductCard - canEditLoanProduct access rules', () => {
  it('denies edit access for active products', () => {
    expect(canEditLoanProduct('Active')).toBe(false);
    expect(canEditLoanProduct('active')).toBe(false);
    expect(canEditLoanProduct('ACTIVE')).toBe(false);
  });

  it('allows edit access for pending approval and rejected products', () => {
    expect(canEditLoanProduct('Pending Approval')).toBe(true);
    expect(canEditLoanProduct('pending approval')).toBe(true);
    expect(canEditLoanProduct('Rejected')).toBe(true);
    expect(canEditLoanProduct('rejected')).toBe(true);
  });

  it('denies edit access for a status it does not recognise', () => {
    // The API answers 403 for these, so offering Edit would only lead to an error.
    expect(canEditLoanProduct('Unknown')).toBe(false);
  });

  it('denies edit access for archived products', () => {
    // Archived is retired, not a draft. Rewriting the terms of a product already
    // taken off the marketplace rewrites the record of what was offered — and
    // now that the bank catalog lists archived products, the button is reachable.
    expect(canEditLoanProduct('Archived')).toBe(false);
    expect(canEditLoanProduct('archived')).toBe(false);
  });

  it('denies edit access when status is null or undefined', () => {
    expect(canEditLoanProduct(null)).toBe(false);
    expect(canEditLoanProduct(undefined)).toBe(false);
    expect(canEditLoanProduct('')).toBe(false);
  });
});
