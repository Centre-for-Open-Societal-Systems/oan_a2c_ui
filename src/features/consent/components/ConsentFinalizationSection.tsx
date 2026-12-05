import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { toast } from '@/lib/toast';
import { AlertCircle, Calendar, Database, Eye, FileText, Folder, Loader2, Sparkles, Upload, X } from 'lucide-react';
import { useParams } from 'next/navigation';
import { ChangeEvent, useEffect, useRef, useState } from 'react';
import type { ConsentRequest } from '@/lib/api/api.schemas';
import { consentService } from '../api/consent.service';
import { fetchFarmerDataThunk, selectConsentState, type ConsentAudience } from '../store/consentSlice';
import { groupScopeFields } from '../utils/groupScopeFields';
import { isConsentApproved } from '../utils/isConsentApproved';
// eslint-disable-next-line boundaries/dependencies -- TODO (2026-08-23): needs to be fixed later; hiding for now as this existed before our changes
import { selectFarmerState, selectIsPollingLong } from '@/features/new-lead/store/farmerSlice';
// eslint-disable-next-line boundaries/dependencies -- reuses the shared magic-header PDF validator rather than duplicating a weaker check here
import { PdfValidationError, validateAndEncodePdf } from '@/features/seller/utils/pdf-validation';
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

  // Signed Consent Form State
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [consentFile, setConsentFile] = useState<File | null>(null);
  // Base64 payload produced once, at validation time, so submit doesn't re-read the file.
  const [consentFileData, setConsentFileData] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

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

  useEffect(() => {
    if (consentFile) {
      // URL.createObjectURL/revokeObjectURL is an imperative browser API with
      // required cleanup — can't be computed during render, has to live in an effect.
      const url = URL.createObjectURL(consentFile);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    } else {
      setPreviewUrl(null);
    }
  }, [consentFile]);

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

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      // Extension/MIME are just a quick UX hint — the real check is the %PDF-
      // magic-header + size/encoding validation below, which a renamed or
      // MIME-spoofed non-PDF file cannot pass.
      const { filedata } = await validateAndEncodePdf(file);
      setConsentFile(file);
      setConsentFileData(filedata);
      if (localError) setLocalError(null);
    } catch (err) {
      const errorMsg = err instanceof PdfValidationError
        ? err.message
        : 'Failed to validate the selected PDF file.';
      setLocalError(errorMsg);
      toast.error(errorMsg);
      setConsentFile(null);
      setConsentFileData(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveConsentFile = () => {
    setConsentFile(null);
    setConsentFileData(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFetchFarmerData = async () => {
    setLocalError(null);
    if (audience === 'agent' && !leadId) {
      setLocalError('Missing Lead ID.');
      return;
    }

    const request = dispatch(fetchFarmerDataThunk({
      leadId: leadId || undefined,
      consentFormFilename: consentFile && consentFileData ? consentFile.name : undefined,
      consentFormBase64: consentFile && consentFileData ? consentFileData : undefined,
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

          {/* Dynamic File Upload & Consent reason in side-by-side or clean row layout */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 w-full">
            {/* Left Column: what was approved */}
            <div className="flex flex-col gap-4">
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

            {/* Right Column: Upload signed consent form */}
            <div className="flex flex-col gap-2">
              <label htmlFor="consent-form-upload" className="text-[14px] font-semibold text-[#374151] flex items-center gap-1.5">
                <Upload size={14} className="text-[#6B7280]" />
                Signed Consent Form PDF <span className="text-[12px] font-normal text-[#6B7280]">(optional)</span>
              </label>
              <div className="flex-1 flex flex-col justify-center p-4 bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg">
                {consentFile ? (
                  <div className="flex flex-col gap-3 w-full">
                    <div className="flex items-center justify-between bg-white border border-[#E5E7EB] rounded-md p-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex justify-center items-center w-9 h-9 bg-[#FEF2F2] rounded-md shrink-0">
                          <FileText size={16} className="text-[#DC2626]" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-xs sm:text-sm text-[#111827] truncate max-w-[180px] sm:max-w-[220px]">
                            {consentFile.name}
                          </p>
                          <p className="text-[11px] text-[#6B7280] mt-0.5">
                            {(consentFile.size / (1024 * 1024)).toFixed(2)} MB
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {previewUrl && (
                          <a
                            href={previewUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-center p-1.5 border border-[#E5E7EB] rounded-md hover:bg-gray-50 text-gray-600"
                          >
                            <Eye size={14} />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={handleRemoveConsentFile}
                          className="flex items-center justify-center p-1.5 border border-red-200 text-red-600 rounded-md hover:bg-red-50"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => fileInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        fileInputRef.current?.click();
                      }
                    }}
                    className="flex flex-col items-center justify-center p-4 border border-dashed border-[#D1D5DB] hover:border-[#16A34A] rounded-lg bg-white hover:bg-gray-50 transition-all cursor-pointer min-h-[110px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A] focus-visible:ring-offset-2"
                  >
                    <div className="flex justify-center items-center w-10 h-10 bg-gray-50 rounded-full shadow-[0px_1px_2px_rgba(0,0,0,0.05)] mb-2">
                      <Folder size={18} className="text-[#9CA3AF] fill-current" />
                    </div>
                    <span className="font-medium text-xs sm:text-sm text-center text-[#111827]">
                      Click or drag & drop to upload signed consent PDF
                    </span>
                    <input
                      id="consent-form-upload"
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileChange}
                      accept=".pdf,application/pdf"
                      className="hidden"
                    />
                  </div>
                )}
              </div>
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
