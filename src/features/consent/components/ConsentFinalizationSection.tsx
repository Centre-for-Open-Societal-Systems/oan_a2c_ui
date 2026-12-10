import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { AlertCircle, Calendar, Database, FileText, Loader2, Sparkles } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { ConsentRequest } from '@/lib/api/api.schemas';
import { consentService } from '../api/consent.service';
import { fetchFarmerDataThunk, selectConsentState, type ConsentAudience } from '../store/consentSlice';
import { groupScopeFields } from '../utils/groupScopeFields';
import { isConsentApproved } from '../utils/isConsentApproved';
// eslint-disable-next-line boundaries/dependencies -- TODO (2026-08-23): needs to be fixed later; hiding for now as this existed before our changes
import { selectFarmerState, selectIsPollingLong } from '@/features/new-lead/store/farmerSlice';
import { ProfileSyncLoadingModal } from './modals/ProfileSyncLoadingModal';

interface ConsentFinalizationSectionProps {
  /**
   * The lead the consent is anchored on. Optional so the Development Agent's
   * `/leads/[id]` route keeps reading it from the route param; the farmer's
   * apply page has no such param and passes its own lead explicitly.
   */
  leadId?: string | undefined;
  audience?: ConsentAudience | undefined;
}

export function ConsentFinalizationSection({ leadId: leadIdProp, audience = 'agent' }: ConsentFinalizationSectionProps = {}) {
  const dispatch = useAppDispatch();
  const params = useParams();
  const leadId = leadIdProp || (audience === 'agent' ? (params?.id as string) : undefined) || '';
  const isFarmer = audience === 'farmer';

  const { isOtpVerified, consentDate, isSubmittingConsent, consentError, consentRequestId } = useAppSelector(selectConsentState);
  const isPollingLong = useAppSelector(selectIsPollingLong);
  const { farmerId, farmerDetails, searchedFarmer } = useAppSelector(selectFarmerState);

  // What the farmer approved. Purpose, data scopes and validity are fixed by the
  // Consent Manager when the request is opened, so they are shown, not chosen.
  const [approvedConsent, setApprovedConsent] = useState<ConsentRequest | null>(null);
  const [isLoadingConsentRequest, setIsLoadingConsentRequest] = useState<boolean>(true);
  const [consentRequestError, setConsentRequestError] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  // Handle to the in-flight data fetch (which chains a demographic-sync
  // poll lasting up to 2 minutes) so it can be cancelled if the user navigates away.
  const submitRequestRef = useRef<{ abort: () => void } | null>(null);
  useEffect(() => {
    return () => {
      submitRequestRef.current?.abort();
    };
  }, []);

  const isApproved = isFarmer
    ? !!consentDate
    : isConsentApproved(farmerDetails, consentDate);

  const isOtpVerifiedReady = isFarmer
    ? isOtpVerified
    : (isOtpVerified || farmerDetails?.consent_request_otp_verified === true);

  const activeConsentRequest = consentRequestId || farmerDetails?.consent_request_name || null;

  useEffect(() => {
    if (!isOtpVerifiedReady || isApproved || !activeConsentRequest) return;
    let active = true;
    const load = async () => {
      try {
        setIsLoadingConsentRequest(true);
        setConsentRequestError(null);
        const request = await consentService.getConsentRequest(activeConsentRequest);
        if (active) setApprovedConsent(request);
      } catch {
        if (active) setConsentRequestError('Failed to load the approved consent.');
      } finally {
        if (active) setIsLoadingConsentRequest(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [isOtpVerifiedReady, isApproved, activeConsentRequest]);

  // Only display once the consent is approved and the farmer's data has not been fetched yet
  if (!isOtpVerifiedReady || isApproved) {
    return null;
  }

  if (consentRequestError) {
    return (
      <section className="flex flex-col items-center py-8 px-6 gap-3 w-full bg-white border border-red-100 rounded-xl shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05)]">
        <AlertCircle className="text-red-500" size={32} />
        <p className="text-sm font-semibold text-red-700 text-center">{consentRequestError}</p>
      </section>
    );
  }

  if (isLoadingConsentRequest && activeConsentRequest) {
    return (
      <section className="flex flex-col items-center py-12 gap-3 w-full bg-white border border-[#F1F3F4] rounded-xl shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05)]">
        <Loader2 className="animate-spin text-[#16A34A]" size={32} />
        <p className="text-sm font-medium text-[#4B5563]">Loading the approved consent...</p>
      </section>
    );
  }

  const handleFetchFarmerData = async () => {
    setLocalError(null);
    if (audience === 'agent' && !leadId) {
      setLocalError('Missing Lead ID.');
      return;
    }

    const request = dispatch(fetchFarmerDataThunk({
      leadId: leadId || undefined,
    }));
    submitRequestRef.current = request;
    await request;
  };

  const scopeGroups = groupScopeFields(
    (approvedConsent?.data_scopes ?? []).map((scope, index) => ({ id: index + 1, name: scope, code: scope })),
  );
  const validity = approvedConsent?.validity_from
    ? `${approvedConsent.validity_from} to ${approvedConsent.validity_to || 'expiry'}`
    : null;

  return (
    <>
      <section className="flex flex-col items-center pb-6 gap-4 w-full bg-white border border-[#F1F3F4] shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)] hover:-translate-y-1 hover:shadow-lg transition-all duration-300 rounded-xl">
        {/* Header */}
        <div className="flex flex-col p-5 w-full border-b border-[#dedede] gap-1">
          <h2 className="font-inter font-bold text-[17px] text-[#232F34]">
            Approved Consent
          </h2>
          <p className="text-[13.5px] text-[#4B5563]">
            {isFarmer
              ? 'You approved this consent with the OTP. Your registry data can now be fetched under it.'
              : "The farmer approved this consent with the OTP. Fetch the farmer's registry data under it to continue."}
          </p>
        </div>

        <div className="flex flex-col gap-5 px-6 w-full mt-4">
          {/* Farmer Details Box */}
          <div className="flex flex-row justify-between items-center p-4 border border-[#E5E7EB] rounded-xl bg-[#F9FAFB]">
            <div className="flex flex-row gap-4 items-center">
              {(farmerDetails?.profileImageUrl || searchedFarmer?.profileImageUrl) && (
                <div className="flex-shrink-0">
                  {/* TODO: profileImageUrl isn't run through toProxiedFileUrl (see @/lib/utils) — if it's
                      an absolute external host, the CSP's img-src 'self' already blocks it in production,
                      same underlying issue as the dicebear avatars elsewhere. Not converting to next/image
                      here since that wouldn't fix the actual problem. */}
                  {/* eslint-disable-next-line @next/next/no-img-element -- see TODO above */}
                  <img
                    src={farmerDetails?.profileImageUrl || searchedFarmer?.profileImageUrl}
                    alt="Farmer Profile"
                    className="w-16 h-16 rounded-full object-cover border-2 border-[#16A34A] shadow-sm bg-white"
                  />
                </div>
              )}
              <div className="flex flex-col gap-2 items-start">
                <span className="px-2 py-0.5 bg-[#E8F5E9] text-[#16A34A] text-[10px] font-bold tracking-wider rounded uppercase">
                  {isFarmer ? 'APPLICANT' : 'SELECTED FARMER'}
                </span>
                <div className="flex flex-col gap-1.5">
                  <span className="font-bold text-[#1F2937] text-lg bg-[#E0E7FF] px-1.5 rounded-sm w-fit leading-tight uppercase">
                    {farmerDetails?.firstName || searchedFarmer?.firstName || ''} {farmerDetails?.lastName || searchedFarmer?.lastName || ''}
                  </span>
                  <span className="text-sm text-[#6B7280]">
                    Farmer ID: <span className="bg-[#E0E7FF] px-1 rounded-sm font-medium text-[#4B5563] ml-1">{farmerId || '—'}</span>
                  </span>
                  {(farmerDetails?.phoneNumber || searchedFarmer?.phoneNumber) && (
                    <span className="text-sm text-[#6B7280]">
                      Phone: <span className="font-medium text-[#4B5563] ml-1">{farmerDetails?.phoneNumber || searchedFarmer?.phoneNumber}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Approved consent metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
            <div className="flex flex-col gap-2">
              <span className="text-[14px] font-semibold text-[#374151] flex items-center gap-1.5">
                <Sparkles size={14} className="text-[#16A34A]" />
                Purpose
              </span>
              <span className="text-[14px] text-[#111827] bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg px-3 py-2">
                {approvedConsent?.purpose || '—'}
              </span>
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-[14px] font-semibold text-[#374151] flex items-center gap-1.5">
                <Calendar size={14} className="text-[#6B7280]" />
                Valid
              </span>
              <span className="text-[14px] text-[#111827] bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg px-3 py-2">
                {validity || '—'}
              </span>
            </div>
          </div>

          {/* Data scopes the consent covers */}
          <div className="flex flex-col gap-2">
            <span className="text-[14px] font-semibold text-[#374151] flex items-center gap-1.5">
              <FileText size={14} className="text-[#6B7280]" />
              Registry Data Covered
            </span>
            <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg p-4 space-y-4">
              {scopeGroups.length === 0 ? (
                <p className="text-[13px] text-[#6B7280]">No data scopes were recorded for this consent.</p>
              ) : (
                scopeGroups.map((group) => (
                  <div key={group.key} className="space-y-2">
                    <h4 className="text-[12px] font-bold text-[#6B7280] uppercase tracking-wide">{group.title}</h4>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-3 gap-y-1">
                      {group.fields.map(({ field, label }) => (
                        <li key={field.id} title={field.name} className="min-w-0 break-words text-[13px] font-medium text-[#374151] p-2">
                          {label}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Fetch the farmer's data */}
          <div className="flex flex-col gap-3 pt-2">
            <button
              type="button"
              onClick={handleFetchFarmerData}
              disabled={isSubmittingConsent}
              className="w-full xl:w-auto xl:self-end shrink-0 flex flex-row justify-center items-center gap-2 px-6 py-[10px] bg-[#16A34A] hover:bg-[#15803D] shadow-[0px_1px_2px_rgba(0,0,0,0.05)] rounded-md font-inter font-medium text-[14px] leading-5 text-white transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
            >
              <Database size={15} />
              <span className='font-semibold'>{isSubmittingConsent ? 'Fetching Farmer Data...' : 'Fetch Farmer Data'}</span>
            </button>

            {(localError || consentError) && (
              <p role="alert" aria-live="assertive" className="text-red-500 text-[14px] font-medium m-0 mt-1">
                {localError || consentError}
              </p>
            )}
          </div>
        </div>
      </section>
      <ProfileSyncLoadingModal isOpen={isPollingLong} />
    </>
  );
}
