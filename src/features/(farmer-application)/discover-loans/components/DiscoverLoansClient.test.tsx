import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { CatalogProduct } from '@/types/loan-catalog';
import DiscoverLoansClient, { applyHrefFor } from './DiscoverLoansClient';

const product = { name: 'PROD-1', product_name: 'Seed Loan' } as CatalogProduct;

const mockSearchParams = new URLSearchParams();
vi.mock('next/navigation', () => ({
  useSearchParams: () => mockSearchParams,
}));

vi.mock('@/components/loan-catalog/CatalogBrowser', () => ({
  default: ({
    renderCard,
  }: {
    renderCard: (p: CatalogProduct, c: Record<string, never>) => ReactNode;
  }) => <div>{renderCard(product, {})}</div>,
}));
vi.mock('@/components/loan-catalog/CatalogCard', () => ({
  default: ({ actions }: { actions: ReactNode }) => <div>{actions}</div>,
}));
vi.mock('../../api/farmerApi', () => ({
  getCatalog: vi.fn(),
  saveBookmark: vi.fn(),
  removeBookmark: vi.fn(),
}));

describe('applyHrefFor', () => {
  it('sends a farmer to the apply flow for the product', () => {
    expect(applyHrefFor('farmer', product)).toBe('/discover-loans/apply/PROD-1');
  });

  it('sends a development agent to the Leads dashboard when no leadId is present', () => {
    expect(applyHrefFor('development-agent', product)).toBe('/leads');
  });

  it('sends a development agent to loan-discovery apply when leadId is present', () => {
    expect(
      applyHrefFor('development-agent', product, { leadId: 'LD-1', creditInfoId: 'CI-1' })
    ).toBe('/loan-discovery/apply/PROD-1?leadId=LD-1&creditInfoId=CI-1');
  });
});

describe('DiscoverLoansClient Apply Now', () => {
  it('links a farmer to the apply route by default', () => {
    render(<DiscoverLoansClient />);
    expect(screen.getByRole('link', { name: /apply now/i })).toHaveAttribute(
      'href',
      '/discover-loans/apply/PROD-1'
    );
  });

  it('hides Apply Now for a development agent when no leadId is present', () => {
    render(<DiscoverLoansClient portal="development-agent" />);
    expect(screen.queryByRole('link', { name: /apply now/i })).not.toBeInTheDocument();
  });

  it('links a development agent to the apply page when leadId is in search params', () => {
    mockSearchParams.set('leadId', 'LD-9');
    mockSearchParams.set('creditInfoId', 'CI-2');
    render(<DiscoverLoansClient portal="development-agent" />);
    expect(screen.getByRole('link', { name: /apply now/i })).toHaveAttribute(
      'href',
      '/loan-discovery/apply/PROD-1?leadId=LD-9&creditInfoId=CI-2'
    );
    mockSearchParams.delete('leadId');
    mockSearchParams.delete('creditInfoId');
  });
});
