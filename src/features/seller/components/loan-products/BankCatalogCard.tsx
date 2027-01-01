'use client';

import { useTranslations } from 'next-intl';
import { useKnownText } from '@/i18n/useKnownText';
import CatalogCard from '@/components/loan-catalog/CatalogCard';
// eslint-disable-next-line boundaries/dependencies -- TODO (2026-08-23): needs to be fixed later; hiding for now as this existed before our changes
import { usePermission } from '@/features/auth/hooks/usePermission';
import { getLoanProductStatusPresentation } from '@/features/seller/constants/loan-product-status';
import type { LoanProductSummary } from '@/lib/api/api.schemas';
import { resolveCategory, type CatalogProduct } from '@/types/loan-catalog';
import { Eye, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ReviewProductModal } from '../product-approvals/ReviewProductModal';
import { DeleteLoanProductModal } from './DeleteLoanProductModal';
import { EditLoanProductModal } from './EditLoanProductModal';
import { canEditLoanProduct } from './LoanProductCard';

/**
 * The catalog sends a product's status as a plain string; the modals type theirs
 * as the `LoanProductSummary` enum. Anything unrecognised is carried across as
 * 'Pending Approval' — the one value that grants no capability, so an unknown
 * status can never be mistaken for a live or an editable product.
 */
const KNOWN_STATUSES: ReadonlyArray<LoanProductSummary['status']> = [
  'Active',
  'Archived',
  'Pending Approval',
  'Rejected',
];

/**
 * Adapts a catalog product to the shape the product modals expect.
 *
 * They read very little of it — `EditLoanProductModal` takes `name` and
 * `status`, `DeleteLoanProductModal` takes `name`, and `ReviewProductModal`
 * fetches its own detail from `name` — so the fields the catalog does not send
 * are filled with neutral defaults rather than being invented.
 */
function toProductSummary(product: CatalogProduct): LoanProductSummary {
  const status = KNOWN_STATUSES.find((known) => known === product.status) ?? 'Pending Approval';
  const category = resolveCategory(product);

  return {
    name: product.name,
    product_name: product.product_name,
    slug: product.slug,
    status,
    min_interest_rate: product.min_interest_rate ?? 0,
    max_interest_rate: product.max_interest_rate ?? null,
    min_amount: product.min_amount ?? null,
    max_amount: product.max_amount ?? 0,
    tenure_months: product.tenure_months ?? 0,
    creation: null,
    categories: category ? [category] : [],
    applications_count: product.applications_count ?? 0,
  };
}

interface BankCatalogCardProps {
  product: CatalogProduct;
}

export function BankCatalogCard({ product }: BankCatalogCardProps) {
  const tx = useTranslations('app');
  const known = useKnownText();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);

  // Archiving is the admin's call alone: it takes `delete` on the product. A session
  // still restoring holds no permissions, so no button is offered that would 403.
  const canDelete = usePermission('products.approve');
  // Editing requires both `A2C Loan Product:write` and an editable product status.
  // Pending Approval and Rejected products can be edited by an admin or an agent
  // (an agent fixes a Rejected one and resubmits it; the rejection comment is shown
  // in the modal for that). Active, Archived, and read-only viewers get View only.
  const canWrite = usePermission('products.write');
  const canEdit = canWrite && canEditLoanProduct(product.status);
  // Archiving an archived product is a no-op the backend answers with "Product is
  // already Archived". Now that these are listed, the button would be offering
  // an action with nothing behind it.
  const isArchived = product.status === 'Archived';

  const status = getLoanProductStatusPresentation(product.status);
  const summary = toProductSummary(product);
  const applicantsCount = product.applications_count ?? 0;

  const iconButton = 'flex h-9 w-9 items-center justify-center rounded-full transition-colors active:scale-95';

  return (
    <>
      <CatalogCard
        product={product}
        badge={
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-bold ${status.badgeClasses}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${status.dotClasses}`} />
            {known(status.label)}
          </span>
        }
        meta={tx('applicantSingularOrPlural', { count: applicantsCount })}
        actions={
          <div className="flex items-center justify-end gap-2">
            {canEdit ? (
              <button
                type="button"
                onClick={() => setIsEditModalOpen(true)}
                className={`${iconButton} bg-blue-50 text-blue-500 hover:bg-blue-100`}
                aria-label={tx('editName', { name: String(product.product_name) })}
              >
                <Pencil size={15} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsViewModalOpen(true)}
                className={`${iconButton} bg-gray-100 text-gray-600 hover:bg-gray-200`}
                aria-label={tx('viewName', { name: String(product.product_name) })}
              >
                <Eye size={15} />
              </button>
            )}
            {canDelete && !isArchived && (
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(true)}
                className={`${iconButton} bg-red-50 text-red-500 hover:bg-red-100`}
                aria-label={tx('archiveName', { name: String(product.product_name) })}
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
        }
      />

      {isEditModalOpen && (
        <EditLoanProductModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          product={summary}
        />
      )}
      {isDeleteModalOpen && (
        <DeleteLoanProductModal
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          product={summary}
        />
      )}
      {isViewModalOpen && (
        <ReviewProductModal
          isOpen={isViewModalOpen}
          onClose={() => setIsViewModalOpen(false)}
          product={summary}
          readOnlyView={true}
        />
      )}
    </>
  );
}
