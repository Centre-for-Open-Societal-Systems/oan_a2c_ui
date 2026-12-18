import type { CatalogProduct } from '@/types/loan-catalog';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import CatalogCard from './CatalogCard';

const LONG_BANK = 'a'.repeat(140);

const product = { name: 'LP-1', product_name: 'Teff Loan', bank_name: LONG_BANK } as CatalogProduct;

describe('CatalogCard with a very long bank name (A2C-596)', () => {
  it('cuts the bank name under the title off and keeps the full name on hover', () => {
    render(<CatalogCard product={product} actions={null} />);

    const line = screen.getAllByTitle(LONG_BANK).find((el) => el.tagName === 'P');
    expect(line).toBeDefined();
    expect(line).toHaveClass('truncate');
  });

  it('cuts the bank name in the placeholder banner off too', () => {
    render(<CatalogCard product={product} actions={null} />);

    const banner = screen.getAllByTitle(LONG_BANK).find((el) => el.tagName === 'SPAN' && el.className.includes('uppercase'));
    expect(banner).toBeDefined();
    expect(banner).toHaveClass('truncate', 'max-w-full');
  });
});
