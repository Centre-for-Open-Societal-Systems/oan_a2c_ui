"use client";

import { useKnownText } from '@/i18n/useKnownText';
import { useTranslations } from 'next-intl';
import { Send, FileText, AlertCircle, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { toast } from '@/lib/toast';
import { logger } from '@/lib/logger';
import { useAppSelector } from '@/store/hooks';
import { selectConsentState } from '@/features/consent';
import { existingDraftIdOf, startApplication, submitApplication, updateApplication } from '../../api/farmerApi';
import type { DetailedLoanProduct, FarmerLoanApplication } from '../../types';

interface CreditInformationProps {
  product: DetailedLoanProduct;
  /** The draft being resumed, when the farmer came from My Applications. */
  draft?: FarmerLoanApplication | null;
}

export default function CreditInformation({ product, draft = null }: CreditInformationProps) {
  const known = useKnownText();
  const tf = useTranslations('farmer');
  const router = useRouter();
  const { consentDate, consentRequestId } = useAppSelector(selectConsentState);

  // A resumed draft whose saved consent still stands needs no second consent.
  const isConsentCompleted = !!consentDate || draft?.consent_verified === true;

  const [requestedAmount, setRequestedAmount] = useState(draft?.requested_amount != null ? String(draft.requested_amount) : '');
  const [loanPurpose, setLoanPurpose] = useState(draft?.loan_reason ?? '');
  const [draftId, setDraftId] = useState<string | null>(draft?.application_id ?? null);

  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Empty means the farmer has not entered an amount yet; a draft is saved without it.
  const getNumericAmount = (): number | undefined => {
    const raw = requestedAmount.replace(/[,\s]/g, '');
    if (!raw) return undefined;
    // Anything but a plain number ("1.2.3", "12abc") is invalid, not silently reduced.
    return /^\d+(\.\d+)?$/.test(raw) ? Number(raw) : 0;
  };

  // The backend leaves a field alone when it is not sent, so clearing one that is
  // already saved on the draft cannot be stored. Say so rather than appear to save it.
  const clearedSavedField = (amount: number | undefined): string | null => {
    if (draft?.requested_amount != null && amount === undefined) return 'amount';
    if (draft?.loan_reason && !loanPurpose.trim()) return 'purpose';
    return null;
  };

  /**
   * Saves what the farmer has entered so far and returns the draft's id: creates
   * the draft, or updates the one already open. A farmer has one draft per
   * product, so a 409 on create means it exists — update that one instead.
   */
  const persistDraft = async (amount: number | undefined): Promise<string> => {
    const body = {
      ...(amount !== undefined ? { requested_amount: amount } : {}),
      ...(loanPurpose.trim() ? { loan_reason: loanPurpose.trim() } : {}),
      ...(consentRequestId ? { consent_request: consentRequestId } : {}),
    };
    const update = async (id: string) => {
      if (Object.keys(body).length > 0) await updateApplication({ application_id: id, ...body });
      setDraftId(id);
      return id;
    };
    if (draftId) return update(draftId);
    try {
      const createRes = await startApplication({ loan_product: product.name, ...body });
      // The backend wraps the id in `data`; older responses returned it bare.
      const rawData = createRes.data ?? createRes;
      const appId = (rawData as { application_id?: string })?.application_id || (rawData as unknown as string);
      if (!appId) throw new Error('Application created but application_id was not returned.');
      setDraftId(appId);
      return appId;
    } catch (err) {
      const existing = existingDraftIdOf(err);
      if (!existing) throw err;
      return update(existing);
    }
  };

  const handleSaveDraft = async () => {
    if (!product.name) {
      toast.error(known('Missing loan product reference.'));
      return;
    }
    const amount = getNumericAmount();
    if (amount !== undefined && amount <= 0) {
      toast.error(known('Enter an amount greater than zero, or leave it empty to save without one.'));
      return;
    }

    const cleared = clearedSavedField(amount);
    if (cleared) {
      const msg = tf('cannotBeCleared', { field: known(cleared) });
      setActionError(msg);
      toast.error(known(msg));
      return;
    }

    setActionError(null);
    setIsSavingDraft(true);
    try {
      await persistDraft(amount);
      toast.success(known('Application saved as draft!'));
      router.push('/my-applications');
    } catch (err) {
      logger.error('Failed to save draft application', err);
      const msg = err instanceof Error ? err.message : 'Failed to save draft application.';
      setActionError(msg);
      toast.error(known(msg));
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handleSubmitApplication = async () => {
    if (!product.name) {
      toast.error(known('Missing loan product reference.'));
      return;
    }

    if (!isConsentCompleted) {
      setActionError('Consent authorization is required before submitting your application. Please complete the consent section above.');
      toast.error(known('Please complete consent authorization before submitting.'));
      return;
    }

    const amount = getNumericAmount();
    if (amount === undefined || amount <= 0) {
      toast.error(known('Please enter a valid loan amount.'));
      return;
    }
    if (!loanPurpose.trim()) {
      toast.error(known('Please enter the loan purpose.'));
      return;
    }

    setActionError(null);
    setIsSubmitting(true);
    try {
      const appId = await persistDraft(amount);
      await submitApplication(appId);

      toast.success(known('Loan application submitted successfully!'));
      router.push('/my-applications');
    } catch (err) {
      logger.error('Failed to submit loan application', err);
      const msg = err instanceof Error ? err.message : 'Failed to submit loan application.';
      setActionError(msg);
      toast.error(known(msg));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl p-6 mb-6 border border-line-soft shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)] hover:-translate-y-1 hover:shadow-lg transition-all duration-300">
      <div className="border-b border-gray-200 pb-4 mb-6 -mx-6 px-6 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-gray-900">{tf('creditInformation')}</h3>
          <p className="text-xs text-gray-500 mt-0.5">{tf('specifyYourRequestedLoanAmountAndBusiness')}</p>
        </div>
      </div>

      <div className="flex flex-col gap-5 mb-6">
        <div>
          <label htmlFor="loan-amount-input" className="block text-sm font-medium text-gray-700 mb-2">
            {tf('requestedAmountEtb')} <span className="text-red-500">*</span>
          </label>
          <input
            id="loan-amount-input"
            type="text"
            value={requestedAmount}
            onChange={(e) => setRequestedAmount(e.target.value)}
            placeholder="e.g. 150000"
            className="w-full bg-white border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand-green focus:border-brand-green placeholder:text-gray-400 transition-all"
          />
          {product.min_amount !== undefined && product.max_amount !== undefined && (
            <p className="text-[11px] text-gray-400 mt-1">
              {tf('amountRange', { min: product.min_amount.toLocaleString(), max: product.max_amount.toLocaleString() })}
            </p>
          )}
        </div>

        <div className="w-full">
          <label htmlFor="loan-purpose-input" className="block text-sm font-medium text-gray-700 mb-2">{tf('loanPurpose')} <span className="text-red-500">*</span></label>
          <textarea
            id="loan-purpose-input"
            value={loanPurpose}
            onChange={(e) => setLoanPurpose(e.target.value)}
            placeholder={tf('eGSeedsFertilizerAndIrrigationEquipment')}
            rows={3}
            className="w-full bg-white border border-gray-200 rounded-lg px-4 py-3 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand-green focus:border-brand-green placeholder:text-gray-400 transition-all resize-y"
          />
        </div>
      </div>

      {actionError && <ErrorAlert className="mb-6">{known(actionError)}</ErrorAlert>}

      {/* Submission Actions Footer */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-gray-100">
        <div className="text-xs text-gray-500 flex items-center gap-2">
          {!isConsentCompleted ? (
            <span className="flex items-center gap-1.5 text-amber-600 font-medium">
              <AlertCircle size={14} /> {tf('consentAuthorizationPending')}
            </span>
          ) : (
            <span className="text-brand-green-dark font-medium">
              {tf('readyForSubmission')}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <button
            type="button"
            onClick={handleSaveDraft}
            disabled={isSavingDraft || isSubmitting}
            className="flex-1 sm:flex-none px-5 py-2.5 border border-gray-300 hover:bg-gray-50 text-gray-700 font-bold text-sm rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isSavingDraft ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
            {tf('saveAsDraft')}
          </button>

          <button
            type="button"
            onClick={handleSubmitApplication}
            disabled={isSubmitting || isSavingDraft}
            className="flex-1 sm:flex-none px-6 py-2.5 bg-brand-green hover:bg-green-700 text-white font-bold text-sm rounded-xl shadow-sm transition-all disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {tf('submitting')}
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                {tf('submitApplication')}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

