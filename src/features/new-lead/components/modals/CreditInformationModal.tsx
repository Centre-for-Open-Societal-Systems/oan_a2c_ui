import { useTranslations } from 'next-intl';
import { useKnownText } from '@/i18n/useKnownText';
import { Portal } from '@/components/Portal';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { SelectField } from '@/components/ui/SelectField';
import { isBankCatalogHidden } from '@/lib/featureFlags';
// eslint-disable-next-line boundaries/dependencies -- Lead creation modal consumes marketplace catalog to populate loan product dropdown
import { getCatalog } from '@/features/(farmer-application)/api/farmerApi';
// eslint-disable-next-line boundaries/dependencies -- Lead creation modal consumes marketplace catalog to populate loan product dropdown
import type { FarmerLoanProduct } from '@/features/(farmer-application)/types';
import { resolveCategory } from '@/types/loan-catalog';
import { Building2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NumericInput } from '@/components/ui/NumericInput';
import { formatAmount, formatRateRange, formatTenure } from '@/lib/format/loanTerms';
import { creditInfoSchema, type CreditInfoFormData } from '../../schemas/credit.schema';

/** The saved entry an edit starts from. */
export interface CreditInfoInitialValues {
  productId?: string;
  loanType: string;
  amount: string;
  purpose: string;
}

interface CreditInformationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreditInfoFormData & { productId?: string }) => Promise<void>;
  /** When set, the modal edits this entry instead of adding a new one. */
  initial?: CreditInfoInitialValues;
}

const FALLBACK_SUBMIT_ERROR = 'Failed to add credit information';

/**
 * Pull the backend's message (and per-field details) out of whatever the submit
 * rejected with. The thunk rejects with the flat envelope `{ message, details }`
 * (e.g. "This bank is not active, so its loan products cannot be selected."),
 * a bare string for non-API failures, or, in an older shape, `{ message: { message } }`.
 */
export function readSubmitError(err: unknown): { message: string; details?: Record<string, string> } {
  if (typeof err === 'string' && err) return { message: err };
  if (err && typeof err === 'object') {
    const { message, details } = err as { message?: unknown; details?: unknown };
    const nested =
      message && typeof message === 'object' ? (message as { message?: unknown; details?: unknown }) : undefined;
    const text = typeof message === 'string' ? message : nested?.message;
    const rawDetails = details ?? nested?.details;
    const fieldErrors =
      rawDetails && typeof rawDetails === 'object'
        ? (Object.fromEntries(
            Object.entries(rawDetails).filter(([, v]) => typeof v === 'string'),
          ) as Record<string, string>)
        : undefined;
    return {
      message: typeof text === 'string' && text ? text : FALLBACK_SUBMIT_ERROR,
      ...(fieldErrors && Object.keys(fieldErrors).length ? { details: fieldErrors } : {}),
    };
  }
  return { message: FALLBACK_SUBMIT_ERROR };
}

export function CreditInformationModal({ isOpen, onClose, onSubmit, initial }: CreditInformationModalProps) {
  const known = useKnownText();
  const tx = useTranslations('app');
  const hideLoanCatalog = isBankCatalogHidden();
  const [products, setProducts] = useState<FarmerLoanProduct[]>([]);

  // null = the field is untouched, so it shows the saved value when editing
  // (the product label can only be worked out once the catalog has loaded).
  const [typedLoanType, setLoanType] = useState<string | null>(null);
  const [typedLoanAmount, setLoanAmount] = useState<string | null>(null);
  const [typedPurposeMessage, setPurposeMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (hideLoanCatalog) return;
    if (isOpen) {
      getCatalog({ limit: 100 })
        .then((res) => {
          setProducts(res?.data?.products || []);
        })
        .catch(() => {
          setProducts([]);
        });

      // This modal stays mounted while closed (isOpen just gates the render
      // via the early return below), so its form state must be reset here on
      // reopen rather than relying on unmount/remount to clear stale values.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoanType(null);
      setLoanAmount(null);
      setPurposeMessage(null);
      setError(null);
      setFieldErrors({});
      setIsSubmitting(false);
    }
  }, [hideLoanCatalog, isOpen]);

  if (!isOpen || hideLoanCatalog) return null;

  // Banks can each offer a product with the same name (e.g. two "Crop Loan"s).
  // Keying the dropdown on the bare name collapsed them into one option and made
  // the first bank's product the only one selectable, so a name shared by
  // several products is disambiguated with its bank.
  const nameCounts = new Map<string, number>();
  for (const p of products) {
    nameCounts.set(p.product_name, (nameCounts.get(p.product_name) ?? 0) + 1);
  }
  const optionLabel = (p: FarmerLoanProduct) =>
    (nameCounts.get(p.product_name) ?? 0) > 1
      ? `${p.product_name} — ${p.bank_name || p.bank}`
      : p.product_name;

  // An edit starts from the saved product; one that is no longer in the catalog
  // (e.g. withdrawn) keeps its loan type as the label and is sent as such.
  const initialProduct = initial?.productId ? products.find((p) => p.name === initial.productId) : undefined;
  const initialLoanType = initial ? (initialProduct ? optionLabel(initialProduct) : initial.loanType) : '';
  const loanType = typedLoanType ?? initialLoanType;
  const loanAmount = typedLoanAmount ?? initial?.amount ?? '';
  const purposeMessage = typedPurposeMessage ?? initial?.purpose ?? '';

  const handleSubmit = async () => {
    // 1. Run local Zod schema validation
    const validationResult = creditInfoSchema.safeParse({ loanType, loanAmount, purposeMessage });
    if (!validationResult.success) {
      // Set field errors from Zod validation
      const issues = validationResult.error.flatten().fieldErrors;
      const formattedErrors: Record<string, string> = {};
      for (const [key, messages] of Object.entries(issues)) {
        if (messages && messages.length > 0 && messages[0] !== undefined) {
          formattedErrors[key] = messages[0];
        }
      }
      setFieldErrors(formattedErrors);
      setError('Please correct the validation errors below.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setFieldErrors({});
    try {
      const selectedProduct = products.find((p) => optionLabel(p) === validationResult.data.loanType);
      const payload: CreditInfoFormData & { productId?: string } = { ...validationResult.data };
      if (selectedProduct?.name) {
        payload.productId = selectedProduct.name;
      }
      await onSubmit(payload);
    } catch (err) {
      setIsSubmitting(false);
      const { message, details } = readSubmitError(err);
      setError(message);
      setFieldErrors(details ?? {});
    }
  };

  const amountError = fieldErrors.loan_amount || fieldErrors.loanAmount;
  const typeError = fieldErrors.loan_type || fieldErrors.loanType;
  const purposeError = fieldErrors.purpose_message || fieldErrors.purposeMessage;

  // Clear a field's error (and the general banner) as soon as the user edits it,
  // so a stale validation message/red border doesn't linger after a fix.
  const clearFieldError = (...keys: string[]) => {
    setFieldErrors((prev) => {
      if (!keys.some((k) => k in prev)) return prev;
      const next = { ...prev };
      for (const k of keys) delete next[k];
      return next;
    });
    setError(null);
  };

  const selectedProduct = products.find((p) => optionLabel(p) === loanType);
  const selectedCategory = selectedProduct ? resolveCategory(selectedProduct) : undefined;

  const productOptions = products.map(optionLabel);

  const modalContent = (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-[9999] bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4"
        onClick={onClose}
      >
        <div
          className="relative flex flex-col items-start p-0 w-[95%] sm:w-[799px] max-w-full bg-white rounded-[10px] shadow-xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="box-border flex flex-row justify-between items-center p-6 w-full h-[77px] border-b border-line">
            <h2 className="font-inter font-semibold text-[18px] leading-[28px] tracking-[-0.439453px] text-ink">
              {initial ? tx('editCreditInformationAlt') : tx('creditInformation')}
            </h2>
            <button
              onClick={onClose}
              className="flex flex-col items-start p-[4px_4px_0px] w-[28px] h-[28px] rounded-[4px] hover:bg-gray-100 transition-colors"
            >
              <X size={20} color="var(--color-ink)" strokeWidth={1.66667} />
            </button>
          </div>

          <div
            className="w-full"
            onKeyDown={(e) => {
              // Preserve Enter-to-submit now that there is no native <form>.
              // Ignore Enter in the textarea so it can still insert newlines.
              if (e.key === 'Enter' && (e.target as HTMLElement).tagName !== 'TEXTAREA') {
                e.preventDefault();
                handleSubmit();
              }
            }}
          >
            {/* Body */}
            <div className="flex flex-col items-start p-[24px_24px_0px] gap-[16px] w-full">
              {/* General Error Banner */}
              {error && <ErrorAlert>{known(error)}</ErrorAlert>}

              {/* Form Fields Container */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[24px] w-full">

                {/* Loan Product Row */}
                <div className="flex flex-col items-start p-0 gap-[6px] w-full">
                  <label className="font-roboto font-medium text-[14px] leading-[20px] text-ink">
                    {tx('loanProduct')} <span className="text-red-500">*</span>
                  </label>
                  <div className="w-full relative z-50">
                    <SelectField
                      options={productOptions}
                      value={loanType}
                      onChange={(v) => {
                        setLoanType(v);
                        clearFieldError('loan_type', 'loanType');
                      }}
                      error={typeError}
                      placeholder={tx('selectLoanProduct')}
                    />
                  </div>
                </div>

                {/* Loan Amount Row */}
                <div className="flex flex-col items-start p-0 gap-[6px] w-full">
                  <label className="font-roboto font-medium text-[14px] leading-[20px] text-ink">
                    {tx('loanAmount')} <span className="text-red-500">*</span>
                  </label>
                  <NumericInput
                    placeholder={tx('enterLoanAmount')}
                    value={loanAmount}
                    onChange={(e) => {
                      setLoanAmount(e.target.value);
                      clearFieldError('loan_amount', 'loanAmount');
                    }}
                    className={`box-border flex flex-row items-center p-[8px_16px] w-full h-[44px] bg-white border rounded-[8px] font-roboto font-normal text-[14px] leading-[16px] text-ink placeholder:text-legacy-c6c6c6 outline-none focus:ring-1 ${amountError
                      ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                      : 'border-brand-green focus:border-brand-green focus:ring-brand-green'
                      }`}
                  />
                  {amountError && (
                    <span className="text-red-500 font-roboto text-xs mt-1">
                      {known(amountError)}
                    </span>
                  )}
                </div>

              {/* Product Details Card (Shown on Selection) */}
              {selectedProduct && (
                <div className="w-full min-w-0 bg-brand-wash border border-legacy-bbf7d0 rounded-[8px] p-3.5 flex flex-col gap-2 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-1.5 text-brand-green-dark font-semibold text-xs min-w-0">
                      <Building2 size={15} className="text-brand-green shrink-0" />
                      <span className="min-w-0 break-words [overflow-wrap:anywhere]">{selectedProduct.bank_name || selectedProduct.bank || tx('lendingInstitution')}</span>
                    </div>
                    {selectedCategory && (
                      <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-brand-tint text-brand-green-dark capitalize shrink-0">
                        {selectedCategory.replace(/-/g, ' ')}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-legacy-bbf7d0/60 text-xs">
                    <div className="min-w-0">
                      <span className="text-ink-soft text-[11px] block font-medium">{tx('allowableAmount')}</span>
                      <span className="font-semibold text-ink break-words [overflow-wrap:anywhere]">
                        {selectedProduct.min_amount != null && selectedProduct.max_amount != null
                          ? `${formatAmount(selectedProduct.min_amount)} – ${formatAmount(selectedProduct.max_amount)}`
                          : selectedProduct.max_amount != null
                            ? tx('upTo', { amount: formatAmount(selectedProduct.max_amount) })
                            : selectedProduct.min_amount != null
                              ? tx('fromAmount', { amount: formatAmount(selectedProduct.min_amount) })
                              : '—'}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <span className="text-ink-soft text-[11px] block font-medium">{tx('interestRate')}</span>
                      <span className="font-semibold text-ink break-words [overflow-wrap:anywhere]">
                        {formatRateRange(selectedProduct.min_interest_rate, selectedProduct.max_interest_rate)}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <span className="text-ink-soft text-[11px] block font-medium">{tx('tenure')}</span>
                      <span className="font-semibold text-ink break-words [overflow-wrap:anywhere]">
                        {formatTenure(selectedProduct.tenure_months)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

                {/* Purpose Message Row */}
                <div className="flex flex-col items-start p-0 gap-[6px] w-full sm:col-span-2">
                  <label className="font-roboto font-medium text-[14px] leading-[20px] text-ink">
                    {tx('purposeMessage')} <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    placeholder={tx('enterPurposeMessage')}
                    value={purposeMessage}
                    onChange={(e) => {
                      setPurposeMessage(e.target.value);
                      clearFieldError('purpose_message', 'purposeMessage');
                    }}
                    className={`box-border flex flex-row justify-center items-start p-[12px_16px] w-full h-[140px] bg-white border rounded-[8px] font-roboto font-normal text-[14px] leading-[16px] text-ink placeholder:text-legacy-c6c6c6 outline-none focus:ring-1 resize-none ${
                      purposeError
                        ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                        : 'border-line-strong focus:border-blue focus:ring-blue'
                    }`}
                  />
                  {purposeError && (
                    <span className="text-red-500 font-roboto text-xs mt-1">
                      {known(purposeError)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="box-border flex flex-row justify-end items-center p-[24px] gap-[12px] w-full h-[87px] border-t border-line mt-[24px]">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="box-border flex flex-col justify-center items-center p-[8px_16px] w-[76.86px] h-[40px] bg-white border border-legacy-d4d4d4 shadow-[0px_1px_2px_rgba(0,0,0,0.05)] rounded-[8px] hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span className="font-roboto font-medium text-[14px] leading-[20px] text-center text-ink">
                  {tx('cancel')}
                </span>
              </button>

              <button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting || !loanType || !loanAmount || !purposeMessage}
                className="relative flex flex-row justify-center items-center p-[10px_24px] min-w-[93px] h-[40px] bg-brand-green rounded-[8px] hover:bg-brand-green-dark transition-colors overflow-hidden disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-brand-green"
              >
                <div className="absolute inset-0 bg-white/0 shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.1),0px_2px_4px_-2px_rgba(0,0,0,0.1)] rounded-[8px]" />
                <span className="relative z-10 font-roboto font-semibold text-[14px] leading-[20px] text-center text-white flex items-center gap-2">
                  {isSubmitting ? (
                    <>
                      <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      {tx('submitting')}
                    </>
                  ) : (
                    tx('submit')
                  )}
                </span>
              </button>
            </div>
          </div>

        </div>
      </div>
    </>
  );

  return <Portal>{modalContent}</Portal>;
}
