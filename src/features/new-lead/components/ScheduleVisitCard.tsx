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
  location = 'Location Not Set'
}: ScheduleVisitCardProps) {
  const tx = useTranslations('app');
  const dispatch = useAppDispatch();
  const { visitSchedule } = useAppSelector(selectVisitState);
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
  const [isCompleting, setIsCompleting] = useState(false);
  const [isMarkingMissed, setIsMarkingMissed] = useState(false);
  const [errorFeedback, setErrorFeedback] = useState<string | null>(null);
  const activeLeadId = normalizeLeadId(params?.id as string);

  const isPassed = isScheduled && visitDate ? new Date(visitDate) < new Date() : false;
  const isMissingForVerification = Boolean(verificationBlocked) && !isScheduled && !visitSchedule?.date;
  const canReschedule = visitSchedule?.canReschedule === true;
  const completeStatus = visitSchedule?.allowedStatuses?.find((s) => /complet/i.test(s));
  const missedStatus = visitSchedule?.allowedStatuses?.find((s) => /miss/i.test(s));
  const canComplete = visitSchedule?.canComplete === true && Boolean(completeStatus);
  const canMarkMissed = visitSchedule?.canMarkMissed === true && Boolean(missedStatus);



  const handleSave = async (scheduleDetails: VisitScheduleDetails) => {
    const activeLeadId = params?.id as string;
    if (!activeLeadId) {
      throw new Error("Missing Lead ID");
    }
    await dispatch(scheduleVisitThunk({
      leadId: activeLeadId,
      ...scheduleDetails
    })).unwrap();

    // Fetch the schedules and specific lead info to update the UI live without reloading
    await Promise.all([
      dispatch(fetchVisitSchedulesThunk(activeLeadId)).unwrap(),
    ]);

    setIsModalOpen(false);
  };

  const handleCompleteVisit = async () => {
    const scheduleId = visitSchedule?.id;
    if (!scheduleId || !completeStatus) {
      setErrorFeedback("Schedule ID not found. Try refreshing the page.");
      return;
    }

    setIsCompleting(true);
    try {
      await dispatch(updateVisitScheduleStatusThunk({
        leadId: activeLeadId,
        scheduleId,
        status: completeStatus
      })).unwrap();

      // Refresh schedules list to clear the scheduled state live
      await dispatch(fetchVisitSchedulesThunk(activeLeadId)).unwrap();
    } catch (err) {
      logger.error("Failed to complete visit:", err);
      setErrorFeedback(typeof err === 'string' ? err : (err instanceof Error && err.message) || 'Failed to complete visit');
    } finally {
      setIsCompleting(false);
    }
  };

  const handleMissedVisit = async () => {
    const scheduleId = visitSchedule?.id;
    if (!scheduleId || !missedStatus) {
      setErrorFeedback("Schedule ID not found. Try refreshing the page.");
      return;
    }

    setIsMarkingMissed(true);
    try {
      await dispatch(updateVisitScheduleStatusThunk({
        leadId: activeLeadId,
        scheduleId,
        status: missedStatus
      })).unwrap();

      // Refresh schedules list to clear the scheduled state live
      await dispatch(fetchVisitSchedulesThunk(activeLeadId)).unwrap();
    } catch (err) {
      logger.error("Failed to mark visit as missed:", err);
      setErrorFeedback(typeof err === 'string' ? err : (err instanceof Error && err.message) || 'Failed to mark visit as missed');
    } finally {
      setIsMarkingMissed(false);
    }
  };

  const formattedDate = visitDate ? new Date(visitDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : 'No date set';

  return (
    <div className={`flex flex-col items-start bg-white border shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)] hover:-translate-y-1 hover:shadow-lg transition-all duration-300 rounded-xl w-full relative overflow-hidden ${isMissingForVerification ? 'border-danger border-l-4' : 'border-line-soft'
      }`}>
      {/* Left blue/red strip */}
      <div className={`absolute left-0 top-0 bottom-0 w-1 z-10 ${isMissingForVerification ? 'bg-danger' : 'bg-blue'}`} />

      <div className={`flex flex-row items-center p-4 px-6 w-full border-b border-page ${isMissingForVerification ? 'bg-danger-wash' : 'bg-blue-wash'}`}>
        <div className="flex flex-row items-center gap-2">
          {isScheduled ? <Clock size={18} className={isMissingForVerification ? 'text-danger' : 'text-legacy-1e3a8a'} /> : <Calendar size={18} className={isMissingForVerification ? 'text-danger' : 'text-legacy-1e3a8a'} />}
          <h3 className={`font-inter font-semibold text-lg leading-5 ${isMissingForVerification ? 'text-danger' : 'text-legacy-1e3a8a'}`}>
            {isScheduled ? (isPassed ? tx('visitOverdue') : tx('upcomingVisit')) : tx('scheduleVisit')}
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
        {isScheduled ? (
          <div className="flex flex-col items-start gap-1 w-full">
            <div className="font-inter font-bold text-lg leading-7 text-ink">
              {formattedDate}
            </div>
            <div className="flex flex-row items-start gap-1.5 w-full min-w-0">
              <MapPin size={14} className="text-subtle shrink-0 mt-0.5" />
              <span className="font-inter font-normal text-sm leading-5 text-ink-soft min-w-0 break-words [overflow-wrap:anywhere]">
                {location}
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
          {isScheduled ? (
            <div className="flex flex-col gap-2 w-full">
              {isPassed && canComplete && (
                <button
                  onClick={handleCompleteVisit}
                  disabled={isCompleting || isMarkingMissed || isFinalized}
                  className={`flex flex-row justify-center items-center px-4 py-2.5 gap-2 w-full h-[40px] border shadow-[0px_1px_2px_rgba(0,0,0,0.05)] rounded-md transition-colors ${isFinalized
                    ? 'bg-brand-green border-line-strong text-subtle cursor-not-allowed'
                    : 'bg-brand-green border-brand-green-dark hover:bg-brand-green-dark text-white disabled:opacity-50'
                    }`}
                >
                  {isCompleting ? (
                    <span className="text-white font-inter font-medium text-sm leading-5">{tx('completing')}</span>
                  ) : (
                    <>
                      <CheckCircle size={14} className={isFinalized ? 'text-legacy-c1dfcc' : 'text-white'} />
                      <span className={`font-inter font-semibold text-sm leading-5 text-center ${isFinalized ? 'text-legacy-c1dfcc' : 'text-white'}`}>
                        {tx('completeVisit')}
                      </span>
                    </>
                  )}
                </button>
              )}
              {isPassed && canMarkMissed && (
                <button
                  onClick={handleMissedVisit}
                  disabled={isCompleting || isMarkingMissed || isFinalized}
                  className={`flex flex-row justify-center items-center px-4 py-2.5 gap-2 w-full h-[40px] border shadow-[0px_1px_2px_rgba(0,0,0,0.05)] rounded-md transition-colors ${isFinalized
                    ? 'bg-danger border-line-strong text-legacy-fca5a5 cursor-not-allowed'
                    : 'bg-danger border-danger hover:bg-danger text-white disabled:opacity-50'
                    }`}
                >
                  {isMarkingMissed ? (
                    <span className="text-white font-inter font-medium text-sm leading-5">{tx('updating')}</span>
                  ) : (
                    <>
                      <XCircle size={14} className={isFinalized ? 'text-legacy-fca5a5' : 'text-white'} />
                      <span className={`font-inter font-semibold text-sm leading-5 text-center ${isFinalized ? 'text-legacy-fca5a5' : 'text-white'}`}>
                        {tx('markAsMissed')}
                      </span>
                    </>
                  )}
                </button>
              )}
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
        title="Error"
        message={errorFeedback ?? ''}
      />
    </div>
  );
}
