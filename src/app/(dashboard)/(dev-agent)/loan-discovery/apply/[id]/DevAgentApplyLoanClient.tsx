'use client';

import { useTranslations } from 'next-intl';
import { useKnownText } from '@/i18n/useKnownText';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { Loader } from '@/components/ui/Loader';
import { NumericInput } from '@/components/ui/NumericInput';
import { getProduct } from '@/features/(farmer-application)/api/farmerApi';
import ApplicationHeader from '@/features/(farmer-application)/apply-loan/components/ApplicationHeader';
import type { DetailedLoanProduct } from '@/features/(farmer-application)/types';
import { readSubmitError } from '@/features/new-lead/components/modals/CreditInformationModal';
import { creditInfoSchema } from '@/features/new-lead/schemas/credit.schema';
import {
  addCreditInfoThunk,
  fetchCreditInfoThunk,
  selectCreditInfo,
  updateCreditInfoThunk,
} from '@/features/new-lead/store/newLeadSlice';
import { isBankCatalogHidden } from '@/lib/featureFlags';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/toast';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { resolveCategory } from '@/types/loan-catalog';
import { AlertCircle, ArrowLeft, Loader2, Send } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

interface DevAgentApplyLoanClientProps {
  productId: string;
}

export default function DevAgentApplyLoanClient({ productId }: DevAgentApplyLoanClientProps) {
  const known = useKnownText();
  const tx = useTranslations('app');
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();

  const leadId = searchParams?.get('leadId') ?? null;
  const creditInfoId = searchParams?.get('creditInfoId') ?? null;
  const hideLoanCatalog = isBankCatalogHidden();
  const creditInfoList = useAppSelector(selectCreditInfo);
  const existingEntry = useMemo(
    () => (creditInfoId ? creditInfoList.find((c) => c.id === creditInfoId) : undefined),
    [creditInfoId, creditInfoList],
  );

  const [loanProduct, setLoanProduct] = useState<DetailedLoanProduct | null>(null);
  const [isLoadingProduct, setIsLoadingProduct] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  const [typedAmount, setTypedAmount] = useState<string | null>(null);
  const [typedPurpose, setTypedPurpose] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (hideLoanCatalog) return;
    let isMounted = true;
    const fetchProduct = async () => {
      setIsLoadingProduct(true);
      setLoadFailed(false);
      try {
        const res = await getProduct(productId);
        const product = res.data?.product;
        if (!isMounted) return;
        if (product) {
          setLoanProduct(product);
        } else {
          setLoadFailed(true);
        }
      } catch (e) {
        logger.error('Failed to load loan product details', e);
        if (isMounted) setLoadFailed(true);
      } finally {
        if (isMounted) setIsLoadingProduct(false);
      }
    };
    fetchProduct();
    return () => {
      isMounted = false;
    };
  }, [hideLoanCatalog, productId]);

  useEffect(() => {
    if (hideLoanCatalog) return;
    if (leadId && creditInfoId && !existingEntry) {
      dispatch(fetchCreditInfoThunk(leadId));
    }
  }, [dispatch, hideLoanCatalog, leadId, creditInfoId, existingEntry]);

  const loanAmount = typedAmount ?? existingEntry?.amount ?? '';
  const purposeMessage = typedPurpose ?? existingEntry?.purpose ?? '';

  const backHref = useMemo(() => {
    if (!leadId) return '/loan-discovery';
    const params = new URLSearchParams({ leadId });
    if (creditInfoId) params.set('creditInfoId', creditInfoId);
    return `/loan-discovery?${params.toString()}`;
  }, [leadId, creditInfoId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hideLoanCatalog || !leadId || !loanProduct?.name) return;

    setSubmitError(null);
    setFieldErrors({});

    const parsed = creditInfoSchema.safeParse({
      loanType: resolveCategory(loanProduct) || loanProduct.product_name || loanProduct.name,
      loanAmount,
      purposeMessage,
    });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] ? String(issue.path[0]) : 'form';
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const fields = {
        loan_product: loanProduct.name,
        loan_amount: parsed.data.loanAmount.toString(),
        purpose_message: parsed.data.purposeMessage,
      };
      if (creditInfoId) {
        await dispatch(updateCreditInfoThunk({ leadId, creditInfoId, ...fields })).unwrap();
        toast.success(known('Credit information updated!'));
      } else {
        await dispatch(addCreditInfoThunk({ leadId, ...fields })).unwrap();
        toast.success(known('Credit information added!'));
      }
      router.push(`/leads/${encodeURIComponent(leadId)}`);
    } catch (err) {
      const { message, details } = readSubmitError(err);
      setSubmitError(message);
      if (details) setFieldErrors(details);
      toast.error(known(message));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (hideLoanCatalog) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col p-6">
        <div className="w-full max-w-4xl mx-auto p-8 bg-white rounded-2xl border border-line-soft flex flex-col items-center text-center gap-3">
          <div className="bg-red-50 rounded-full w-14 h-14 flex items-center justify-center">
            <AlertCircle className="w-6 h-6 text-icon-red" />
          </div>
          <h2 className="text-xl font-bold text-gray-900">{tx('weCouldNotOpenThisLoan')}</h2>
          <Link
            href={leadId ? `/leads/${encodeURIComponent(leadId)}` : '/leads'}
            className="mt-2 bg-brand-green hover:bg-green-700 text-white font-bold px-5 py-2.5 rounded-xl transition-colors"
          >
            {tx('goToLeads')}
          </Link>
        </div>
      </div>
    );
  }

  if (!leadId) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col p-6">
        <div className="w-full max-w-4xl mx-auto p-8 bg-white rounded-2xl border border-line-soft flex flex-col items-center text-center gap-3">
          <div className="bg-red-50 rounded-full w-14 h-14 flex items-center justify-center">
            <AlertCircle className="w-6 h-6 text-icon-red" />
          </div>
          <h2 className="text-xl font-bold text-gray-900">{tx('selectALeadFirst')}</h2>
          <p className="text-[15px] text-gray-500 max-w-sm leading-relaxed">
            {tx('openALeadAndClickAddOr')}
          </p>
          <Link
            href="/leads"
            className="mt-2 bg-brand-green hover:bg-green-700 text-white font-bold px-5 py-2.5 rounded-xl transition-colors"
          >
            {tx('goToLeads')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col p-6">
      <div className="w-full max-w-4xl mx-auto">
        <Link
          href={backHref}
          className="inline-flex items-center gap-2 text-sm font-bold text-gray-600 hover:text-gray-900 transition-colors mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> {tx('backToLoanDiscovery')}
        </Link>

        {isLoadingProduct ? (
          <div className="mb-6 p-6 bg-white rounded-2xl flex items-center justify-center min-h-[160px] border border-line-soft">
            <Loader label={tx('loadingLoanDetails')} />
          </div>
        ) : loanProduct ? (
          <>
            <ApplicationHeader loan={loanProduct} />

            <form
              onSubmit={handleSubmit}
              className="bg-white rounded-2xl p-6 mb-6 border border-line-soft shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)]"
            >
              <div className="border-b border-gray-200 pb-4 mb-6 -mx-6 px-6">
                <h3 className="text-lg font-bold text-gray-900">
                  {creditInfoId ? tx('updateCreditInformation') : tx('creditInformation')}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  {tx('specifyForLead', { leadId: String(leadId) })}
                </p>
              </div>

              {submitError && <ErrorAlert className="mb-4">{known(submitError)}</ErrorAlert>}

              <div className="flex flex-col gap-5 mb-6">
                <div>
                  <label
                    htmlFor="dev-loan-amount-input"
                    className="block text-sm font-medium text-gray-700 mb-2"
                  >
                    {tx('requestedAmountEtb')} <span className="text-red-500">*</span>
                  </label>
                  <NumericInput
                    id="dev-loan-amount-input"
                    value={loanAmount}
                    onChange={(e) => setTypedAmount(e.target.value)}
                    placeholder="e.g. 150000"
                    className="w-full bg-white border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand-green focus:border-brand-green placeholder:text-gray-400 transition-all"
                  />
                  {loanProduct.min_amount !== undefined && loanProduct.max_amount !== undefined && (
                    <p className="text-[11px] text-gray-400 mt-1">
                      {tx('amountRange', { min: loanProduct.min_amount.toLocaleString(), max: loanProduct.max_amount.toLocaleString() })}
                    </p>
                  )}
                  {(fieldErrors.loanAmount || fieldErrors.loan_amount) && (
                    <p className="text-xs text-red-600 mt-1">
                      {fieldErrors.loanAmount || fieldErrors.loan_amount}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="dev-purpose-message-input"
                    className="block text-sm font-medium text-gray-700 mb-2"
                  >
                    {tx('purposeMessage')} <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    id="dev-purpose-message-input"
                    rows={3}
                    value={purposeMessage}
                    onChange={(e) => setTypedPurpose(e.target.value)}
                    placeholder={tx('describeHowTheLoanWillBeUsed')}
                    className="w-full bg-white border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand-green focus:border-brand-green placeholder:text-gray-400 transition-all"
                  />
                  {(fieldErrors.purposeMessage || fieldErrors.purpose_message) && (
                    <p className="text-xs text-red-600 mt-1">
                      {fieldErrors.purposeMessage || fieldErrors.purpose_message}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3">
                <Link
                  href={`/leads/${encodeURIComponent(leadId)}`}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  {tx('cancel')}
                </Link>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-green hover:bg-green-700 text-white text-sm font-bold transition-colors disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {tx('submitting')}
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      {creditInfoId ? tx('updateAndSubmit') : tx('submit')}
                    </>
                  )}
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="p-8 bg-white rounded-2xl border border-line-soft flex flex-col items-center text-center gap-3">
            <div className="bg-red-50 rounded-full w-14 h-14 flex items-center justify-center">
              <AlertCircle className="w-6 h-6 text-icon-red" />
            </div>
            <h2 className="text-xl font-bold text-gray-900">{tx('weCouldNotOpenThisLoan')}</h2>
            <p className="text-[15px] text-gray-500 max-w-sm leading-relaxed">
              {loadFailed
                ? tx('thisLoanProductIsNoLongerAvailable')
                : tx('thisLoanProductIsNoLongerAvailableAlt')}
            </p>
            <Link
              href={backHref}
              className="mt-2 bg-brand-green hover:bg-green-700 text-white font-bold px-5 py-2.5 rounded-xl transition-colors"
            >
              {tx('browseLoans')}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
