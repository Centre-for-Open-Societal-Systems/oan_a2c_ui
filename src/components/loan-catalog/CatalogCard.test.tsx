import type { CatalogProduct } from '@/types/loan-catalog';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import CatalogCard from './CatalogCard';

const LONG_BANK = 'a'.repeat(140);

const product: CatalogProduct = {
  name: 'LP-1',
  product_name: 'Teff Loan',
  slug: 'teff-loan',
  bank: 'BK-1',
  bank_name: LONG_BANK,
};

// The layout cut-off itself (an ellipsis instead of overflow) is CSS and was
// checked in the browser; jsdom has no layout. What can be asserted here is that a
// reader can still get the whole name.
describe('CatalogCard with a very long bank name (A2C-596)', () => {
  it('keeps the whole bank name in the page text', () => {
    render(<CatalogCard product={product} actions={null} />);

    expect(screen.getAllByText(LONG_BANK).length).toBeGreaterThan(0);
  });

  it('offers the whole name on hover under the title and on the bank badge', () => {
    render(<CatalogCard product={product} actions={null} />);

    const hoverable = screen.getAllByTitle(LONG_BANK);
    expect(hoverable.map((el) => el.tagName).sort()).toEqual(['P', 'SPAN']);
  });

  it('puts no hover text where the mouse cannot reach it', () => {
    render(<CatalogCard product={product} actions={null} />);

    // The faded placeholder text sits under an overlay that ignores the pointer,
    // so a title there would never show.
    for (const el of screen.getAllByTitle(LONG_BANK)) {
      expect(el.closest('.pointer-events-none')).toBeNull();
    }
  });
});
