'use client';

import { useTranslations } from 'next-intl';
import { FeedbackModal } from '@/components/ui/FeedbackModal';
// eslint-disable-next-line boundaries/dependencies -- the shared permission check
import { usePermission } from '@/features/auth/hooks/usePermission';
import { createLeadSchema } from '@/features/new-lead/schemas/lead.schema';
import {
    resetNewLeadDraft, selectNewLeadDraft, submitNewLeadThunk, updateNewLeadDraft, type NewLeadDraft
} from '@/features/new-lead/store/newLeadSlice';
import { logger } from '@/lib/logger';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { LeadInfoSection } from '../LeadInfoSection';


export function CreateLeadForm() {
  const tx = useTranslations('app');
  const router = useRouter();
  const dispatch = useAppDispatch();
  const draft = useAppSelector(selectNewLeadDraft);
  const canCreate = usePermission('leads.create');

  const [showErrorPopup, setShowErrorPopup] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Start from a clean slate every time the create form mounts, so data from a
  // previously viewed lead never leaks into a new submission.
  useEffect(() => {
    dispatch(resetNewLeadDraft());
  }, [dispatch]);

  const handleChange = (field: keyof NewLeadDraft) => (value: string) => {
    setValidationError(null); // Clear error on edit
    dispatch(updateNewLeadDraft({ [field]: value }));
  };

  const handleClear = () => {
    setValidationError(null);
    dispatch(resetNewLeadDraft());
  };

  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    // 1. Zod Validation
    const validationResult = createLeadSchema.safeParse({ phoneNumber: draft.phoneNumber });

    if (!validationResult.success) {
      const errorMsg = validationResult.error.issues[0]?.message || 'Invalid phone number';
      setValidationError(errorMsg);
      logger.warn('Frontend validation failed:', errorMsg);
      return; // Stop early, no API call
    }

    setValidationError(null);
    setIsSubmitting(true);
    try {
      const response = await dispatch(submitNewLeadThunk()).unwrap();
      router.push(response?.lead_id ? `/leads/${response.lead_id}` : '/leads');
    } catch (error) {
      logger.error('Failed to create lead (Backend/System Error):', error);
      const payload = error as { message?: string; details?: Record<string, string> };
      const phoneFieldError = payload?.details?.phone_number;
      const errorMsg = payload?.message || (typeof error === 'string' ? error : (error as Error)?.message || '');
      if (phoneFieldError) {
        setValidationError(phoneFieldError);
      } else if (errorMsg.toLowerCase().includes('already exists')) {
        setValidationError(errorMsg);
      } else {
        setShowErrorPopup(true);
      }
    } finally {
      setIsSubmitting(false);
    }
  };
  if (!canCreate) {
    return <p className="w-full py-12 text-center text-gray-500">{tx('youDoNotHavePermissionToCreate')}</p>;
  }

  return (
    <main className="flex flex-col items-start flex-1 w-full">
      <div className="flex flex-col items-start gap-6 w-full">
        {/* Back Nav */}
        <button
          onClick={() => router.back()}
          className="flex flex-row justify-center items-center gap-2 h-6 text-[#374151] hover:text-[#111827] transition-colors"
        >
          <ArrowLeft size={16} />
          <span className="text-base leading-6 font-semibold">{tx('back')}</span>
        </button>

        {/* Title Banner */}
        <div className="flex flex-row justify-between items-center p-6 w-full bg-white border border-[#F1F3F4] rounded-xl shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)]">
          <div className="flex flex-col items-start gap-1">
            <h1 className="font-roboto font-bold text-2xl leading-8 text-[#111827]">
              {tx('createNewLead')}
            </h1>
            <p className="font-roboto font-normal text-sm leading-5 text-[#6B7280]">
              {tx('manuallyEnterLeadDetailsToBeginThe')}
            </p>
          </div>
        </div>

        {/* Lead Information */}
        <form onSubmit={handleSubmit} className="flex flex-col items-start gap-6 w-full">
          <LeadInfoSection
            isEditable={true}
            phoneNumber={draft.phoneNumber}
            onPhoneNumberChange={handleChange('phoneNumber')}
            phoneError={validationError || ''}
          />

          {/* Form Actions */}
          <div className="flex flex-col sm:flex-row justify-end items-center p-4 sm:p-6 w-full bg-white border border-[#F1F3F4] shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)] rounded-xl gap-4 font-semibold">
            <button
              type="button"
              onClick={handleClear}
              className="flex justify-center items-center px-5 py-2.5 w-full sm:w-auto bg-white border border-[#D1D5DC] rounded-[10px] text-[#364153] font-inter font-medium text-sm hover:bg-gray-50 transition-colors"
            >
              {tx('clearForm')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex justify-center items-center px-5 py-2.5 w-full sm:w-auto bg-[#16A34A] rounded-[10px] text-white font-inter font-medium text-sm shadow-[0px_1px_3px_rgba(0,0,0,0.1),0px_1px_2px_-1px_rgba(0,0,0,0.1)] hover:bg-[#15803d] transition-colors disabled:opacity-70"
            >
              {isSubmitting ? tx('submitting') : tx('submitLead')}
            </button>
          </div>
        </form>

        <FeedbackModal
          isOpen={showErrorPopup}
          onClose={() => setShowErrorPopup(false)}
          type="error"
          title="Error"
          message={tx('failedToSubmitTheFormPleaseCheck')}
          buttonText="Close"
        />
      </div>
    </main>
  );
}
