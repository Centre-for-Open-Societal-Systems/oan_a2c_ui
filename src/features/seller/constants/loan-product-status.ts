// The A2C Loan Product approval workflow has three statuses (a2c_loan_product.json:
// "Pending Approval\nActive\nRejected"). 'Archived' is a soft-delete marker the
// backend also accepts via set_product_status: archived products are hidden from
// the loan-products view rather than deleted. There is no 'Draft'. Keeping the
// presentation for every status in one map means a new status can't silently
// inherit another one's colour — anything unrecognised falls back to the neutral
// "Unknown" badge below.
export type LoanProductStatus = 'Active' | 'Archived' | 'Pending Approval' | 'Rejected';

interface StatusPresentation {
  /** Wording for the bank user, which is not always the raw status value. */
  label: string;
  /** Badge container classes (background + border + text). */
  badgeClasses: string;
  /** The small leading dot. */
  dotClasses: string;
}

export const LOAN_PRODUCT_STATUS_PRESENTATION: Record<LoanProductStatus, StatusPresentation> = {
  'Pending Approval': {
    label: 'Pending Approval',
    badgeClasses: 'bg-gold-wash border-icon-gold/25 text-icon-gold',
    dotClasses: 'bg-icon-gold',
  },
  // Live in the marketplace and visible to farmers.
  Active: {
    label: 'Approved',
    badgeClasses: 'bg-emerald-50 border-brand-green-dark/25 text-brand-green-dark',
    dotClasses: 'bg-emerald-500',
  },
  // Soft-deleted. Deliberately grey, not green: an archived product accepts no
  // new applications and must not read as a live one.
  Archived: {
    label: 'Archived',
    badgeClasses: 'bg-gray-100 border-icon-slate/25 text-icon-slate',
    dotClasses: 'bg-gray-400',
  },
  Rejected: {
    label: 'Rejected',
    badgeClasses: 'bg-red-50 border-icon-red/25 text-icon-red',
    dotClasses: 'bg-red-500',
  },
};

const UNKNOWN_STATUS: StatusPresentation = {
  label: 'Unknown',
  badgeClasses: 'bg-gray-100 border-icon-slate/25 text-icon-slate',
  dotClasses: 'bg-gray-400',
};

/**
 * Presentation for a status coming off the wire.
 *
 * Falls back to a neutral "Unknown" badge rather than assuming the last known
 * status: if the backend adds a fourth option, showing it greyed and unnamed is
 * honest, whereas defaulting to green would claim a product is live when nobody
 * has checked whether it is.
 */
export function getLoanProductStatusPresentation(status: string | null | undefined): StatusPresentation {
  if (status && status in LOAN_PRODUCT_STATUS_PRESENTATION) {
    return LOAN_PRODUCT_STATUS_PRESENTATION[status as LoanProductStatus];
  }
  return UNKNOWN_STATUS;
}
