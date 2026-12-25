'use client';

import { useTranslations } from 'next-intl';
import { prevStep, selectLoanFormState, setStepAPI, submitApplicationAPI } from '@/features/new-loan/store/newLoanFormSlice';
import { logger } from '@/lib/logger';
import type { AppDispatch } from '@/store';
import { ArrowLeft, Check, ChevronDown, Folder, Loader2, Send, User } from 'lucide-react';
import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';

export function Step3ReviewSubmit() {
  const tx = useTranslations('app');
  const dispatch = useDispatch<AppDispatch>();
  const { applicationId, loadingStates, errors } = useSelector(selectLoanFormState);

  const [expandedSection, setExpandedSection] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  // Note: there is no draft save here. This is the review step and has no fields
  // of its own — all loan data is entered in earlier steps and is already
  // persisted (to sessionStorage via the store middleware and to the backend via
  // the per-step thunks). A prior "auto-save" here was a label-only setTimeout
  // that persisted nothing, so it was removed.

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);

    try {
      if (applicationId) {
        await dispatch(submitApplicationAPI(applicationId)).unwrap();
      }

      // The lead's status follows the loan application on the backend; nothing to set here.
      await dispatch(setStepAPI(4)).unwrap();
    } catch (error) {
      logger.error("Failed to submit application", error);
      setLocalError(error instanceof Error ? error.message : String(error) || "An unexpected error occurred during submission.");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="animate-in fade-in slide-in-from-right-8 duration-500 space-y-6">

      <div className="rounded-xl bg-white p-6 shadow-sm border border-[#F1F3F4] rounded-xl shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)] hover:-translate-y-1 hover:shadow-lg transition-all duration-300 ">
        <h2 className="mb-6 text-sm font-bold text-gray-900 border-b border-gray-200 pb-4">{tx('reviewApplication')}</h2>

        <div className="space-y-4">
          {/* Consent & Supporting Documents Section */}
          <div className="flex flex-col rounded-lg border border-gray-200 bg-gray-50/50 transition-colors hover:bg-gray-50">
            <div className="flex items-center justify-between p-4 cursor-pointer gap-2 sm:gap-4" onClick={() => setExpandedSection(prev => prev === 'consent' ? null : 'consent')}>
              <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-600">
                  <User size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-[15px] sm:text-base font-bold text-gray-900 truncate">{tx('consentAndSupportingDocuments')}</h3>
                  <p className="text-[13px] sm:text-sm text-gray-500 truncate">{tx('obtainFarmerSConsentAndUploadRequired')}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 sm:gap-4 shrink-0">
                <span className="flex items-center gap-1 rounded bg-green-100 px-2 py-1 text-[11px] sm:text-xs font-semibold text-green-700">
                  <Check size={12} className="sm:h-3.5 sm:w-3.5" /> {tx('complete')}
                </span>
                <ChevronDown className={`h-5 w-5 shrink-0 text-gray-400 transition-transform duration-300 ${expandedSection === 'consent' ? 'rotate-180' : ''}`} />
              </div>
            </div>

            <div className={`grid transition-all duration-300 ease-in-out ${expandedSection === 'consent' ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
              <div className="overflow-hidden">
                <div className="p-4 pt-4 text-sm font-medium text-green-700 flex items-center gap-2 border-t border-gray-200 bg-green-50/30 justify-center">
                  <Check className={`shrink-0 transition-all duration-500 delay-150 ${expandedSection === 'consent' ? 'scale-125 opacity-100' : 'scale-50 opacity-0'}`} size={18} />
                  <span>{tx('allRequiredConsentAndSupportingDocumentsHave')}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Farmer Details Section */}
          <div className="flex flex-col rounded-lg border border-gray-200 bg-gray-50/50 transition-colors hover:bg-gray-50">
            <div className="flex items-center justify-between p-4 cursor-pointer gap-2 sm:gap-4" onClick={() => setExpandedSection(prev => prev === 'farmer' ? null : 'farmer')}>
              <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-600">
                  <Folder size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-[15px] sm:text-base font-bold text-gray-900 truncate">{tx('farmerDetailsAlt')}</h3>
                  <p className="text-[13px] sm:text-sm text-gray-500 truncate">{tx('reviewTheFarmerProfileInformation')}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 sm:gap-4 shrink-0">
                <span className="flex items-center gap-1 rounded bg-green-100 px-2 py-1 text-[11px] sm:text-xs font-semibold text-green-700">
                  <Check size={12} className="sm:h-3.5 sm:w-3.5" /> {tx('complete')}
                </span>
                <ChevronDown className={`h-5 w-5 shrink-0 text-gray-400 transition-transform duration-300 ${expandedSection === 'farmer' ? 'rotate-180' : ''}`} />
              </div>
            </div>

            <div className={`grid transition-all duration-300 ease-in-out ${expandedSection === 'farmer' ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
              <div className="overflow-hidden">
                <div className="p-4 pt-4 text-sm font-medium text-green-700 flex items-center gap-2 border-t border-gray-200 bg-green-50/30 justify-center">
                  <Check className={`shrink-0 transition-all duration-500 delay-150 ${expandedSection === 'farmer' ? 'scale-125 opacity-100' : 'scale-50 opacity-0'}`} size={18} />
                  <span>{tx('allFarmerProfileDetailsAndAgronomicInformation')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between bg-white px-4 sm:px-6 py-6 shadow-sm mt-8 relative z-0 gap-6 sm:gap-0 border border-[#F1F3F4] rounded-xl shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)] hover:-translate-y-1 hover:shadow-lg transition-all duration-300 ">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 sm:gap-6">
          <div className="flex items-center justify-center sm:justify-start gap-2 text-[15px] font-normal text-[#16335A]">
            <Check className="h-5 w-5 text-[#16335A]" /> {tx('yourProgressIsSavedAutomatically')}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 font-semibold">
          {(errors.submitApp || localError) && (
            <div className="text-sm font-medium text-red-600 sm:mr-4 text-center sm:text-right">
              {errors.submitApp || localError}
            </div>
          )}
          <button type="button" onClick={() => dispatch(prevStep())} disabled={loadingStates.submitApp} className="flex flex-1 sm:flex-none justify-center items-center gap-2 rounded-md border border-gray-300 bg-white px-6 py-2.5 text-sm font-bold text-[#16335A] shadow-sm hover:bg-gray-50 transition-colors disabled:opacity-50">
            <ArrowLeft className="h-4 w-4" /> {tx('previousStep')}
          </button>
          <button type="submit" disabled={loadingStates.submitApp} className="flex flex-1 sm:flex-none justify-center items-center gap-2 rounded-md bg-[#16A34A] px-6 py-2.5 text-[15px] font-semibold text-white shadow-sm hover:bg-[#15803d] transition-colors disabled:opacity-50">
            {loadingStates.submitApp ? (
              <>{tx('submitting')} <Loader2 className="h-4 w-4 animate-spin" /></>
            ) : (
              <>{tx('submitApplication')} <Send className="h-4 w-4" /></>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
