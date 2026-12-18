import { describe, expect, it } from 'vitest';
import {
  initialProductFormState,
  LOAN_TYPE_REQUIRED_MESSAGE,
  optionalNumberText,
  validateProductForm,
  type ProductFormState,
} from './loan-product-form.utils';

const filled: ProductFormState = {
  ...initialProductFormState,
  productName: 'Seed Loan',
  minInterestRate: '5',
  maxAmount: '50000',
  tenureMonths: '12',
};

describe('validateProductForm', () => {
  it('reports every mandatory field, each under its own key, when the form is empty', () => {
    expect(validateProductForm(initialProductFormState, [])).toEqual({
      product_name: 'Product name is required.',
      category: LOAN_TYPE_REQUIRED_MESSAGE,
      min_interest_rate: 'Minimum interest rate is required.',
      max_amount: 'Maximum amount is required.',
      tenure_months: 'Tenure is required.',
    });
  });

  it('accepts a complete form with a Loan Type', () => {
    expect(validateProductForm(filled, ['seed'])).toEqual({});
  });

  it('requires a Loan Type even when every other field is filled (A2C-570)', () => {
    expect(validateProductForm(filled, [])).toEqual({ category: LOAN_TYPE_REQUIRED_MESSAGE });
  });

  it.each([
    ['product name', { productName: '' }, 'product_name'],
    ['product name of only spaces', { productName: '   ' }, 'product_name'],
    ['minimum interest rate', { minInterestRate: '' }, 'min_interest_rate'],
    ['maximum amount', { maxAmount: '' }, 'max_amount'],
    ['tenure', { tenureMonths: '' }, 'tenure_months'],
  ])('flags a missing %s and nothing else', (_label, patch, key) => {
    const errors = validateProductForm({ ...filled, ...patch }, ['seed']);
    expect(Object.keys(errors)).toEqual([key]);
  });

  it('still checks the ordering rules alongside the mandatory ones', () => {
    const errors = validateProductForm(
      { ...filled, minInterestRate: '10', maxInterestRate: '5', minAmount: '60000' },
      ['seed'],
    );
    expect(errors).toEqual({
      max_interest_rate: 'Must be ≥ minimum interest rate.',
      min_amount: 'Must be ≤ maximum amount.',
    });
  });
});

describe('optionalNumberText', () => {
  it('shows an optional number that was set', () => {
    expect(optionalNumberText(12.5)).toBe('12.5');
  });

  it('shows nothing for a field the API stores as 0 or null', () => {
    expect(optionalNumberText(0)).toBe('');
    expect(optionalNumberText(null)).toBe('');
    expect(optionalNumberText(undefined)).toBe('');
  });

  it('lets a product saved without an optional max rate pass validation on edit', () => {
    const form = { ...filled, minInterestRate: '9', maxInterestRate: optionalNumberText(0), minAmount: optionalNumberText(0) };
    expect(validateProductForm(form, ['crop-loan'])).toEqual({});
  });
});
