'use client';

import { useTranslations } from 'next-intl';
import { AccessDenied } from '@/components/AccessDenied';
import CatalogBrowser, { type CatalogCardControls } from '@/components/loan-catalog/CatalogBrowser';
import CatalogCard from '@/components/loan-catalog/CatalogCard';
import { isBankCatalogHidden, isLoanApplicationsHidden } from '@/lib/featureFlags';
import type { CatalogProduct, CatalogQuery } from '@/types/loan-catalog';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback } from 'react';
import { getCatalog, removeBookmark, saveBookmark } from '../../api/farmerApi';

export type DiscoverLoansPortal = 'farmer' | 'development-agent';

export function applyHrefFor(
  portal: DiscoverLoansPortal,
  product: CatalogProduct,
  context?: { leadId?: string | null; creditInfoId?: string | null }
): string {
  if (portal !== 'development-agent') {
    return `/discover-loans/apply/${product.name}`;
  }
  if (!context?.leadId) {
    return '/leads';
  }
  const params = new URLSearchParams({ leadId: context.leadId });
  if (context.creditInfoId) {
    params.set('creditInfoId', context.creditInfoId);
  }
  return `/loan-discovery/apply/${product.name}?${params.toString()}`;
}

export default function DiscoverLoansClient({ portal = 'farmer' }: { portal?: DiscoverLoansPortal }) {
  const tf = useTranslations('farmer');
  const searchParams = useSearchParams();
  const leadId = searchParams?.get('leadId') ?? null;
  const creditInfoId = searchParams?.get('creditInfoId') ?? null;
  // Rethrows: the card renders the new state optimistically and needs to know
  // when the write failed so it can put the bookmark back rather than keep
  // showing a save that never happened.
  const handleBookmarkToggle = useCallback(
    async (product: CatalogProduct, isCurrentlyBookmarked: boolean) => {
      if (isCurrentlyBookmarked) {
        await removeBookmark(product.name);
      } else {
        await saveBookmark(product.name);
      }
    },
    []
  );

  const hideCatalog = isBankCatalogHidden();
  const hideApplications = isLoanApplicationsHidden();

  const renderCard = useCallback(
    (product: CatalogProduct, controls: CatalogCardControls) => {
      // Dev-agent flow selects a loan product for lead credit information (gated on catalogue flag),
      // while the farmer flow creates a loan application (gated on applications flag).
      const showApply =
        portal === 'development-agent' ? !hideCatalog && !!leadId : !hideApplications;
      return (
        <CatalogCard
          key={product.name}
          product={product}
          {...(controls.onBookmarkToggle ? { onBookmarkToggle: controls.onBookmarkToggle } : {})}
          actions={
            showApply ? (
              <Link
                href={applyHrefFor(portal, product, { leadId, creditInfoId })}
                className="w-full bg-brand-green hover:bg-green-700 !text-white font-bold py-2.5 px-3.5 rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 text-sm"
              >
                {tf('applyNowAlt')} <ArrowRight className="w-4 h-4" />
              </Link>
            ) : null
          }
        />
      );
    },
    [hideApplications, hideCatalog, portal, leadId, creditInfoId, tf]
  );

  // The credit-information picker (/loan-discovery) must only show Active
  // products: bank-bound staff otherwise receive every non-Archived status from
  // list_catalog when no status is sent, and saving credit info fails for them.
  const fetchProducts = useCallback(
    (params?: CatalogQuery) =>
      portal === 'development-agent'
        ? getCatalog({ ...params, status: 'Active' })
        : getCatalog(params),
    [portal]
  );

  if (hideCatalog) {
    return <AccessDenied />;
  }

  return (
    <CatalogBrowser
      fetchProducts={fetchProducts}
      renderCard={renderCard}
      onBookmarkToggle={handleBookmarkToggle}
    />
  );
}
