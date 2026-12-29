'use client';

import { useTranslations } from 'next-intl';
import { useKnownText } from '@/i18n/useKnownText';
import { fetchLoanApplicationAPI, selectLoanCurrentStep, selectLoanFormState, setLeadId, setStepAPI } from '@/features/new-loan/store/newLoanFormSlice';
import { useAppDispatch } from '@/store/hooks';
import { ArrowLeft, Check, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { NewLoanProgressBar } from './NewLoanProgressBar';
import { Step1ConsentDocs } from './Step1ConsentDocs';
import { Step2FarmerDetails } from './Step2FarmerDetails';
import { Step3ReviewSubmit } from './Step3ReviewSubmit';
import { Step4Success } from './Step4Success';

const STEP_META = [
  { title: 'Consent & Supporting Documents', subtitle: "Obtain farmer's consent and upload required documents" },
  { title: 'Farmer Details', subtitle: "Capture information about the requested loan and farming activities." },
  { title: 'Review Application', subtitle: "Please review all information before final submission. Resolve any warnings or missing info." },
] as const;

export function NewLoanOrchestrator({ leadId }: { leadId?: string }) {
  const known = useKnownText();
  const tx = useTranslations('app');
  const [isMounted, setIsMounted] = useState(false);
  const currentStep = useSelector(selectLoanCurrentStep);
  const { applicationId, loadingStates } = useSelector(selectLoanFormState);
  const dispatch = useAppDispatch();
  // For step 4, we keep the Step 3 metadata
  const meta = STEP_META[currentStep > 3 ? 2 : currentStep - 1] || { title: '', subtitle: '' };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!isMounted || !leadId) return;
    // Persist the lead ID into the slice so any step (or thunk) can read it
    // from state, rather than re-deriving it from the route.
    dispatch(setLeadId(leadId));
    dispatch(fetchLoanApplicationAPI(leadId));
  }, [isMounted, leadId, dispatch]);

  // Optional: Reset form on unmount to prevent stale data
  useEffect(() => {
    return () => {
      // dispatch(resetForm());
    };
  }, [dispatch]);

  // Prevent hydration mismatch by rendering a loading state on first render
  // or before Redux is fully synced with localStorage on the client.
  if (!isMounted || loadingStates.fetchApp) {
    return (
      <div className="flex flex-col h-64 items-center justify-center text-center">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400 mb-4 mx-auto" />
        <h3 className="text-lg font-medium text-gray-900">{tx('loadingApplication')}</h3>
      </div>
    );
  }

  if (!applicationId) {
    return (
      <div className="flex flex-col h-64 items-center justify-center text-center">
        <div className="text-gray-400 mb-2">
          <Check className="h-10 w-10 mx-auto" />
        </div>
        <h3 className="text-lg font-medium text-gray-900">{tx('applicationNotInitialized')}</h3>
        <p className="text-gray-500 max-w-md mx-auto mt-2 text-sm">
          {tx('youMustStartTheApplicationFromThe')}
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-full space-y-6 pb-4 font-semibold">
      {/* Back Button (hide on success) */}
      {currentStep < 4 && (
        <div className="mb-4">
          <button
            onClick={() => {
              if (currentStep > 1) {
                dispatch(setStepAPI(currentStep - 1));
              } else {
                window.history.back();
              }
            }}
            className="flex items-center gap-2 text-[15px] font-medium text-navy hover:text-gray-900 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" /> {tx('back')}
          </button>
        </div>
      )}

      {/* Header Container */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white px-4 sm:px-6 py-5 border border-line-soft rounded-xl shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)] hover:-translate-y-1 hover:shadow-lg transition-all duration-300">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className={`flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-full text-base sm:text-lg font-bold text-white ${currentStep === 4 ? 'bg-legacy-509f6e' : 'bg-legacy-475569'}`}>
              {currentStep === 4 ? <Check strokeWidth={3} className="h-5 w-5 sm:h-6 sm:w-6" /> : currentStep}
            </div>
            <div>
              <h2 className="text-[17px] sm:text-xl font-bold leading-tight sm:leading-normal text-gray-900">{known(meta.title)}</h2>
              <p className="text-[13px] sm:text-sm text-gray-500 mt-0.5 sm:mt-0">{known(meta.subtitle)}</p>
            </div>
          </div>
      </div>

      <NewLoanProgressBar currentStep={currentStep} />

      <div className="relative min-h-[400px]">
        {currentStep === 1 && <Step1ConsentDocs leadId={leadId} />}
        {currentStep === 2 && <Step2FarmerDetails />}
        {currentStep === 3 && <Step3ReviewSubmit />}
        {currentStep === 4 && <Step4Success />}
      </div>
    </div>
  );
}
