import { useTranslations } from 'next-intl';
import { DatePickerField } from '@/components/ui/DatePickerField';
import { logger } from '@/lib/logger';
import { normalizeLeadId } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { AlertCircle, Calendar, CalendarCheck, CheckCircle, Clock, MapPin, Pencil, XCircle } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { fetchVisitSchedulesThunk, scheduleVisitThunk, selectFarmerState, selectIsLeadFinalized, selectVerificationBlocked, selectVisitState, setVisitSchedule, updateVisitScheduleStatusThunk } from '..';
import type { VisitStatusCategory } from '../api/newLead.service';
import type { VisitScheduleDetails } from './modals/ScheduleNewVisitForm';

const ScheduleNewVisitForm = dynamic(() => import('./modals/ScheduleNewVisitForm').then(mod => mod.ScheduleNewVisitForm), {
  ssr: false,
});
const FeedbackModal = dynamic(() => import('@/components/ui/FeedbackModal').then(mod => mod.FeedbackModal), {
  ssr: false,
});

interface ScheduleVisitCardProps {
  isScheduled?: boolean | undefined;
  visitDate?: string | undefined;
  location?: string | undefined;
}

export function ScheduleVisitCard({
  isScheduled = false,
  visitDate,
  location
}: ScheduleVisitCardProps) {
  const tx = useTranslations('app');
  const dispatch = useAppDispatch();
  const visitState = useAppSelector(selectVisitState);
  const { farmerDetails } = useAppSelector(selectFarmerState);
  const isFinalized = useAppSelector(selectIsLeadFinalized);
  const verificationBlocked = useAppSelector(selectVerificationBlocked);
  const isFarmerDataFetched =
    farmerDetails.farmer_profile_created === true ||
    farmerDetails.consent_request_data_fetched === true ||
    Boolean(farmerDetails.websub_delivered_at);
  const isScheduleDisabled = isFinalized || !isFarmerDataFetched;
  const params = useParams();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeAction, setActiveAction] = useState<string | null>(null);
  const [errorFeedback, setErrorFeedback] = useState<string | null>(null);
  const activeLeadId = normalizeLeadId(params?.id as string);
  const visitSchedule =
    visitState.visitSchedule?.id &&
    normalizeLeadId(visitState.visitSchedule.leadId) === activeLeadId
      ? visitState.visitSchedule
      : null;
  const schedulesLoadedForLead = visitState.schedulesLoadedForLeadId === activeLeadId;
  const hasScheduledVisit = schedulesLoadedForLead
    ? Boolean(visitSchedule)
    : isScheduled || Boolean(visitSchedule);
  const activeVisitDate = schedulesLoadedForLead
    ? visitSchedule?.date
    : visitSchedule?.date || visitDate;
  const activeVisitLocation = visitSchedule?.location || location || tx('locationNotSet');

  const isPassed = hasScheduledVisit && activeVisitDate ? new Date(activeVisitDate) < new Date() : false;
  const isMissingForVerification = Boolean(verificationBlocked) && !hasScheduledVisit && !visitSchedule?.date;
  const canReschedule = visitSchedule?.canReschedule === true;
  const allowedActions = visitSchedule?.allowedActions ?? [];



  const handleSave = async (scheduleDetails: VisitScheduleDetails) => {
    const activeLeadId = params?.id as string;
    if (!activeLeadId) {
      throw new Error("Missing Lead ID");
    }
    await dispatch(scheduleVisitThunk({
      leadId: activeLeadId,
      ...scheduleDetails
    })).unwrap();

    setIsModalOpen(false);
    try {
      await dispatch(fetchVisitSchedulesThunk(activeLeadId)).unwrap();
    } catch (error) {
      logger.error('Visit saved, but refreshing schedules failed:', error);
      setErrorFeedback(tx('visitSavedButRefreshFailed'));
    }
  };

  const handleOutcomeAction = async (actionKey: string, nextState: string, category: VisitStatusCategory) => {
    const scheduleId = visitSchedule?.id;
    if (!scheduleId) {
      setErrorFeedback(tx('scheduleIdNotFound'));
      return;
    }

    setActiveAction(actionKey);
    try {
      await dispatch(updateVisitScheduleStatusThunk({
        leadId: activeLeadId,
        scheduleId,
        status: nextState,
        category,
      })).unwrap();

      // Refresh schedules list to clear the scheduled state live
      await dispatch(fetchVisitSchedulesThunk(activeLeadId)).unwrap();
    } catch (err) {
      logger.error("Failed to update visit status:", err);
      const message = typeof err === 'string'
        ? err
        : (err instanceof Error && err.message) || tx('failedToUpdateVisitStatus');
      setErrorFeedback(
        message === 'Failed to update visit status'
          ? tx('failedToUpdateVisitStatus')
          : message === 'Unknown Cause: Failed to update visit schedule status'
            ? tx('unknownCauseFailedToUpdateVisitSchedule')
            : message
      );
    } finally {
      setActiveAction(null);
    }
  };

  const formattedDate = activeVisitDate
    ? new Date(activeVisitDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    : tx('noDateSet');

  return (
    <div className={`flex flex-col items-start bg-white border shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)] hover:-translate-y-1 hover:shadow-lg transition-all duration-300 rounded-xl w-full relative overflow-hidden ${isMissingForVerification ? 'border-danger border-l-4' : 'border-line-soft'
      }`}>
      {/* Left blue/red strip */}
      <div className={`absolute left-0 top-0 bottom-0 w-1 z-10 ${isMissingForVerification ? 'bg-danger' : 'bg-blue'}`} />

      <div className={`flex flex-row items-center p-4 px-6 w-full border-b border-page ${isMissingForVerification ? 'bg-danger-wash' : 'bg-blue-wash'}`}>
        <div className="flex flex-row items-center gap-2">
          {hasScheduledVisit ? <Clock size={18} className={isMissingForVerification ? 'text-danger' : 'text-legacy-1e3a8a'} /> : <Calendar size={18} className={isMissingForVerification ? 'text-danger' : 'text-legacy-1e3a8a'} />}
          <h3 className={`font-inter font-semibold text-lg leading-5 ${isMissingForVerification ? 'text-danger' : 'text-legacy-1e3a8a'}`}>
            {hasScheduledVisit ? (isPassed ? tx('visitOverdue') : tx('upcomingVisit')) : tx('scheduleVisit')}
          </h3>
          {isMissingForVerification && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-danger-wash border border-icon-red/25 rounded-md text-icon-red text-xs font-medium ml-2">
              <AlertCircle size={12} />
              {tx('requiredForVerification')}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-col items-start p-5 gap-4 w-full">
        {hasScheduledVisit ? (
          <div className="flex flex-col items-start gap-1 w-full">
            <div className="font-inter font-bold text-lg leading-7 text-ink">
              {formattedDate}
            </div>
            <div className="flex flex-row items-start gap-1.5 w-full min-w-0">
              <MapPin size={14} className="text-subtle shrink-0 mt-0.5" />
              <span className="font-inter font-normal text-sm leading-5 text-ink-soft min-w-0 break-words [overflow-wrap:anywhere]">
                {activeVisitLocation}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-start w-full ">
            <DatePickerField
              label="Date"
              value={visitSchedule?.date || ''}
              onChange={(val) => dispatch(setVisitSchedule(val))}
              required
              minDate={new Date(new Date().setHours(0, 0, 0, 0))}
              disabled={isScheduleDisabled}
            />
          </div>
        )}

        <div className="flex flex-col items-start p-3 w-full bg-surface-soft border border-page rounded-md">
          <p className="font-inter font-semibold text-sm leading-5 text-ink-soft">
            {tx('initialAssessmentAndFaydaOtpConsentCollection')}
          </p>
        </div>

        <div className="flex flex-col items-start pt-1 gap-2 w-full font-semibold">
          {hasScheduledVisit ? (
            <div className="flex flex-col gap-2 w-full">
              {allowedActions.map((item) => {
                const isSuccess = item.category === 'completed';
                const isBusy = activeAction !== null;
                const isThisBusy = activeAction === item.action;
                const Icon = isSuccess ? CheckCircle : XCircle;
                const label = isSuccess
                  ? tx('completeVisit')
                  : item.category === 'missed'
                    ? tx('markAsMissed')
                    : tx('unknownVisitAction');
                const busyLabel = isSuccess ? tx('completing') : tx('updating');
                const colorClass = isSuccess
                  ? isFinalized
                    ? 'bg-brand-green border-line-strong text-subtle cursor-not-allowed'
                    : 'bg-brand-green border-brand-green-dark hover:bg-brand-green-dark text-white disabled:opacity-50'
                  : isFinalized
                    ? 'bg-danger border-line-strong text-legacy-fca5a5 cursor-not-allowed'
                    : 'bg-danger border-danger hover:bg-danger text-white disabled:opacity-50';
                const iconClass = isSuccess
                  ? isFinalized ? 'text-legacy-c1dfcc' : 'text-white'
                  : isFinalized ? 'text-legacy-fca5a5' : 'text-white';
                const textClass = iconClass;

                return (
                  <button
                    key={item.action}
                    onClick={() => handleOutcomeAction(item.action, item.next_state, item.category)}
                    disabled={isBusy || isFinalized}
                    className={`flex flex-row justify-center items-center px-4 py-2.5 gap-2 w-full h-[40px] border shadow-[0px_1px_2px_rgba(0,0,0,0.05)] rounded-md transition-colors ${colorClass}`}
                  >
                    {isThisBusy ? (
                      <span className="text-white font-inter font-medium text-sm leading-5">{busyLabel}</span>
                    ) : (
                      <>
                        <Icon size={14} className={iconClass} />
                        <span className={`font-inter font-semibold text-sm leading-5 text-center ${textClass}`}>
                          {label}
                        </span>
                      </>
                    )}
                  </button>
                );
              })}
              {canReschedule && (
                <button
                  onClick={() => setIsModalOpen(true)}
                  disabled={isFinalized}
                  className={`flex flex-row justify-center items-center px-4 py-2 gap-2 w-full border shadow-[0px_1px_2px_rgba(0,0,0,0.05)] rounded-md font-inter font-semibold text-sm transition-colors ${isFinalized
                    ? 'bg-line border-line-strong text-subtle cursor-not-allowed'
                    : 'bg-white border-line-strong text-ink-mid hover:bg-slate-50'
                    }`}
                >
                  <Pencil size={14} className={isFinalized ? 'text-subtle' : 'text-ink-mid'} />
                  {tx('reschedule')}
                </button>
              )}
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                disabled={isScheduleDisabled}
                className={`flex flex-row justify-center items-center px-4 py-2 gap-2 w-full border shadow-[0px_1px_2px_rgba(0,0,0,0.05)] rounded-md font-inter font-semibold text-sm transition-colors ${isScheduleDisabled
                  ? 'bg-line border-line-strong text-subtle cursor-not-allowed'
                  : 'bg-brand-green border-brand-green text-white hover:bg-brand-green-dark'
                  }`}
              >
                <CalendarCheck size={14} className={isScheduleDisabled ? 'text-subtle' : 'text-white'} />
                {tx('schedule')}
              </button>
              {!isFinalized && !isFarmerDataFetched && (
                <p className="font-inter font-normal text-xs leading-4 text-muted w-full text-center">
                  {tx('fetchFarmerDataFirst')}
                </p>
              )}
            </>
          )}
        </div>
      </div>

      {isModalOpen && (
        <ScheduleNewVisitForm
          asModal={true}
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSave={handleSave}
        />
      )}

      <FeedbackModal
        isOpen={!!errorFeedback}
        onClose={() => setErrorFeedback(null)}
        type="error"
        title={tx('error')}
        message={errorFeedback ?? ''}
      />
    </div>
  );
}
