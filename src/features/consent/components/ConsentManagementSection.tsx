import { useTranslations } from 'next-intl';
import { useKnownText } from '@/i18n/useKnownText';
// eslint-disable-next-line boundaries/dependencies -- TODO (2026-08-23): needs to be fixed later; hiding for now as this existed before our changes
import { selectUser } from '@/features/auth/store/authSlice';
// eslint-disable-next-line boundaries/dependencies -- same auth coupling as selectUser above
import { useCan } from '@/features/auth/hooks/useCan';
import { Portal } from '@/components/Portal';
import { logger } from '@/lib/logger';
import { maskSensitiveId, normalizeLeadId } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { AlertCircle, AlertTriangle, CheckCircle2, RotateCcw, ShieldCheck, X } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { ConsentRequestOptionsPayload } from '../api/consent.service';
import { ConsentEvidence, ConsentRequestOptions } from './ConsentRequestOptions';
import { createConsentRequestThunk, resendOtpThunk, selectConsentState, type ConsentAudience } from '../store/consentSlice';
import { isConsentApproved } from '../utils/isConsentApproved';
// eslint-disable-next-line boundaries/dependencies -- TODO (2026-08-23): needs to be fixed later; hiding for now as this existed before our changes
import { searchFarmerThunk, selectFarmerState, setFarmerId } from '@/features/new-lead/store/farmerSlice';
// eslint-disable-next-line boundaries/dependencies -- TODO (2026-08-23): needs to be fixed later; hiding for now as this existed before our changes
import { selectIsLeadFinalized, selectVerificationBlocked, setLeadVerificationOutcome, updateLeadStatusThunk } from '@/features/new-lead/store/newLeadSlice';
// eslint-disable-next-line boundaries/dependencies -- refresh lead details after marking duplicate
import { fetchLeadDetailsThunk } from '@/features/new-lead/store/farmerSlice';

const OTPVerificationModal = dynamic(() => import('./modals/OTPVerificationModal').then(mod => mod.OTPVerificationModal), {
  ssr: false,
});
const ConsentDetailsModal = dynamic(() => import('./modals/ConsentDetailsModal').then(mod => mod.ConsentDetailsModal), {
  ssr: false,
});

interface ConsentManagementSectionProps {
  /**
   * The lead the consent is anchored on. Optional so the Development Agent's
   * `/leads/[id]` route keeps reading it from the route param; the farmer's
   * apply page has no such param and passes its own lead explicitly.
   */
  leadId?: string | undefined;
  audience?: ConsentAudience | undefined;
}

export function ConsentManagementSection({ leadId: leadIdProp, audience = 'agent' }: ConsentManagementSectionProps = {}) {
  const tc = useTranslations('consent');
  const known = useKnownText();
  const dispatch = useAppDispatch();
  const { farmerId: storedFarmerId, isSearchingFarmer, searchedFarmer, farmerDetails, searchError } = useAppSelector(selectFarmerState);
  const { isLoadingConsent, consentError, isOtpVerified, consentDate, duplicateWarning, duplicateOf } = useAppSelector(selectConsentState);
  const isFinalized = useAppSelector(selectIsLeadFinalized);
  const verificationBlocked = useAppSelector(selectVerificationBlocked);
  const params = useParams();
  const leadId = leadIdProp || (audience === 'agent' ? (params?.id as string) : undefined);
  const isFarmer = audience === 'farmer';
  const isLeadFrozen = !isFarmer && isFinalized;
  // A farmer acts only for themselves (A2C-563): once the backend holds their Fayda
  // ID it is pre-filled and cannot be changed. Before their first lookup there is
  // none, so the field stays editable and the backend records the one it finds.
  const user = useAppSelector(selectUser);
  // Whoever manages leads (the helpdesks) redoing consent has to see it through:
  // there is no way back to the old one (A2C-645).
  const canKeepConsent = !useCan('A2C Lead', 'write');
  const ownFaydaId = isFarmer ? user?.faydaId?.trim() || null : null;
  // The apply page clears the farmer slice in an effect that runs after this one,
  // which blanked the stored ID and hid the OTP request. Read the farmer's own ID
  // straight from their account, never only from the slice.
  const farmerId = ownFaydaId ?? storedFarmerId;
  useEffect(() => {
    if (ownFaydaId && storedFarmerId !== ownFaydaId) dispatch(setFarmerId(ownFaydaId));
  }, [ownFaydaId, storedFarmerId, dispatch]);
  const [isOtpModalOpen, setIsOtpModalOpen] = useState(false);
  const [isConsentModalOpen, setIsConsentModalOpen] = useState(false);
  const [isRedoingConsent, setIsRedoingConsent] = useState(false);
  const [isMarkDuplicateOpen, setIsMarkDuplicateOpen] = useState(false);
  const [isMarkingDuplicate, setIsMarkingDuplicate] = useState(false);
  const [markDuplicateError, setMarkDuplicateError] = useState<string | null>(null);
  const markDuplicateDialogRef = useRef<HTMLDivElement | null>(null);
  const markDuplicateTriggerRef = useRef<HTMLElement | null>(null);
  const sectionHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const isMarkingDuplicateRef = useRef(isMarkingDuplicate);
  useEffect(() => {
    isMarkingDuplicateRef.current = isMarkingDuplicate;
  }, [isMarkingDuplicate]);
  const [maskedPhone, setMaskedPhone] = useState<string>('');
  const [evidenceState, setEvidenceState] = useState<{ farmerId: string; file: ConsentEvidence } | undefined>();
  const [consentOptions, setConsentOptions] = useState<ConsentRequestOptionsPayload>({});
  const [isOptionsReady, setIsOptionsReady] = useState(false);

  const activeEvidence =
    !isOtpVerified && evidenceState?.farmerId === farmerId ? evidenceState.file : undefined;

  const handleEvidenceChange = (file: ConsentEvidence | undefined) => {
    setEvidenceState(file && farmerId ? { farmerId, file } : undefined);
  };

  const isApproved = isFarmer
    ? !!consentDate
    : isConsentApproved(farmerDetails, consentDate);

  const isOtpVerifiedReady = isFarmer
    ? isOtpVerified
    : (isOtpVerified || farmerDetails?.consent_request_otp_verified === true);

  const isVerified = !isRedoingConsent && (isApproved || isOtpVerifiedReady);

  // Highlight as a verification blocker only if a verify attempt failed and consent is not yet approved.
  const isMissingForVerification = verificationBlocked && !isApproved;

  const resolveMaskedPhone = (apiMaskedPhone?: string | null): string => {
    const trimmed = apiMaskedPhone?.trim();
    if (trimmed && /\d/.test(trimmed)) {
      return trimmed;
    }
    return searchedFarmer?.phoneNumber?.trim() || farmerDetails?.phoneNumber?.trim() || '';
  };

  // Opens a consent request; the Consent Manager sends the farmer an OTP. Returns true on success.
  const createConsentRequest = async (): Promise<boolean> => {
    if (!farmerId) return false;
    try {
      const resultAction = await dispatch(
        createConsentRequestThunk({ farmerId, leadId, ...consentOptions, evidence: activeEvidence })
      );
      if (createConsentRequestThunk.fulfilled.match(resultAction)) {
        const resolvedPhone = resolveMaskedPhone(resultAction.payload?.masked_phone);
        if (resolvedPhone) {
          setMaskedPhone(resolvedPhone);
        }
        return true;
      }
      return false;
    } catch (e) {
      logger.error('Failed to create consent request', e);
      return false;
    }
  };

  // A new code for the same consent request, as the Consent Manager's resend-otp does.
  const resendOtp = async (): Promise<boolean> => {
    try {
      const resultAction = await dispatch(resendOtpThunk({ leadId }));
      if (resendOtpThunk.fulfilled.match(resultAction)) {
        const resolvedPhone = resolveMaskedPhone(resultAction.payload?.masked_phone);
        if (resolvedPhone) {
          setMaskedPhone(resolvedPhone);
        }
        return true;
      }
      return false;
    } catch (e) {
      logger.error('Failed to resend OTP', e);
      return false;
    }
  };

  const handleSendOtp = async () => {
    if (await createConsentRequest()) {
      setIsOtpModalOpen(true);
    }
  };

  const canRequestConsent = isFarmer ? !!farmerId?.trim() : !!searchedFarmer?.firstName;

  const hasEmptySpecificSelection =
    consentOptions.consent_type === 'specific' &&
    Array.isArray(consentOptions.allowed_data_field_ids) &&
    consentOptions.allowed_data_field_ids.length === 0;

  const rawFaydaId = farmerId || farmerDetails?.faydaId || '';
  const displayFaydaId = rawFaydaId
    ? isFarmer
      ? rawFaydaId
      : maskSensitiveId(rawFaydaId)
    : '***********';

  const activeDuplicateOf = duplicateOf || farmerDetails?.duplicateOf || '';
  const canMarkDuplicate =
    !isFarmer &&
    !isLeadFrozen &&
    farmerDetails?.canMarkDuplicate === true &&
    Boolean(activeDuplicateOf) &&
    Boolean(leadId);

  const handleConfirmMarkDuplicate = async () => {
    if (!leadId || !activeDuplicateOf) return;
    setIsMarkingDuplicate(true);
    setMarkDuplicateError(null);
    try {
      const resultAction = await dispatch(
        updateLeadStatusThunk({
          leadId,
          status: 'Duplicate',
          reason: `Marked as duplicate of ${activeDuplicateOf}`,
          duplicateOf: activeDuplicateOf,
        })
      );
      if (updateLeadStatusThunk.fulfilled.match(resultAction)) {
        setIsMarkDuplicateOpen(false);
        dispatch(
          setLeadVerificationOutcome({
            status: resultAction.payload.response?.new_status,
            isTerminal: true,
            duplicateOf: activeDuplicateOf,
          })
        );
        dispatch(fetchLeadDetailsThunk(leadId));
      } else {
        setMarkDuplicateError(
          (resultAction.payload as string) || tc('markDuplicateError')
        );
      }
    } catch (e) {
      logger.error('Failed to mark lead as duplicate', e);
      setMarkDuplicateError(tc('markDuplicateError'));
    } finally {
      setIsMarkingDuplicate(false);
    }
  };

  useEffect(() => {
    if (!isMarkDuplicateOpen) return;

    const dialogEl = markDuplicateDialogRef.current;
    const getFocusable = () =>
      dialogEl
        ? Array.from(
            dialogEl.querySelectorAll<HTMLElement>(
              'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
            )
          )
        : [];

    const focusable = getFocusable();
    (focusable[0] ?? dialogEl)?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isMarkingDuplicateRef.current) {
        setIsMarkDuplicateOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !dialogEl) return;
      const items = getFocusable();
      if (items.length === 0) {
        event.preventDefault();
        return;
      }
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const active = document.activeElement as HTMLElement | null;
      if (event.shiftKey) {
        if (!active || active === first || !dialogEl.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (!active || active === last || !dialogEl.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      const trigger = markDuplicateTriggerRef.current;
      if (trigger && trigger.isConnected) {
        trigger.focus();
      } else {
        sectionHeadingRef.current?.focus();
      }
    };
  }, [isMarkDuplicateOpen]);

  return (
    <section className={`flex flex-col items-center pb-6 gap-4 w-full bg-white border shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)] hover:-translate-y-1 hover:shadow-lg transition-all duration-300 rounded-xl ${isMissingForVerification ? 'border-danger border-l-4' : 'border-line-soft'}`}>
      <div className="flex flex-row items-center justify-between p-5 w-full border-b border-legacy-dedede">
        <h2 ref={sectionHeadingRef} tabIndex={-1} className="font-inter font-semibold text-lg leading-7 flex items-center gap-2 text-ink focus:outline-none">
          <ShieldCheck size={20} className="text-muted" />
          {tc('management')}
          {isMissingForVerification && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-danger-wash border border-icon-red/25 rounded-md text-icon-red text-xs font-medium">
              <AlertCircle size={12} />
              {tc('requiredForVerification')}
            </span>
          )}
        </h2>
        {isApproved && !isRedoingConsent && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 border border-brand-green-dark/25 text-brand-green-dark text-xs font-bold rounded-full">
            <CheckCircle2 size={13} /> {tc('active')}
          </span>
        )}
        {!isApproved && isOtpVerifiedReady && !isRedoingConsent && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 border border-icon-gold/25 text-icon-gold text-xs font-bold rounded-full">
            <CheckCircle2 size={13} /> {tc('approvedPending')}
          </span>
        )}
      </div>

      <div className="flex flex-col items-start px-4 sm:px-6 w-full gap-1">
        {!isFarmer && !isLeadFrozen && (duplicateWarning || farmerDetails?.duplicateWarning) && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3 mb-3 w-full rounded-lg bg-gold-wash border border-icon-gold/25 text-ink"
          >
            <AlertTriangle size={16} className="text-icon-gold shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex flex-col gap-1 text-[13px] leading-5 min-w-0 flex-1">
              <span className="font-semibold">{tc('possibleDuplicateTitle')}</span>
              <span>
                {activeDuplicateOf
                  ? tc('possibleDuplicateBody', { leadId: activeDuplicateOf })
                  : (duplicateWarning || farmerDetails?.duplicateWarning)}
              </span>
              <div className="flex flex-wrap items-center gap-3 mt-1">
                {activeDuplicateOf && (
                  <Link
                    href={`/leads/${encodeURIComponent(normalizeLeadId(activeDuplicateOf))}`}
                    className="font-semibold text-brand-green hover:underline w-fit"
                  >
                    {tc('viewOtherLead', { leadId: activeDuplicateOf })}
                  </Link>
                )}
                {canMarkDuplicate && (
                  <button
                    type="button"
                    onClick={(e) => {
                      markDuplicateTriggerRef.current = e.currentTarget;
                      setMarkDuplicateError(null);
                      setIsMarkDuplicateOpen(true);
                    }}
                    className="inline-flex items-center px-3 py-1 rounded-md border border-danger/30 bg-danger-wash text-icon-red text-xs font-semibold hover:bg-danger/10 transition-colors cursor-pointer"
                  >
                    {tc('markAsDuplicate')}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
        {isMarkDuplicateOpen && (
          <Portal>
            <div
              className="fixed inset-0 z-modal flex items-center justify-center bg-ink/40 backdrop-blur-sm p-4"
              role="dialog"
              aria-modal="true"
              aria-labelledby="mark-duplicate-title"
              onClick={() => {
                if (!isMarkingDuplicate) setIsMarkDuplicateOpen(false);
              }}
            >
              <div
                ref={markDuplicateDialogRef}
                tabIndex={-1}
                className="w-full max-w-md rounded-xl bg-white border border-line-soft shadow-xl p-5 flex flex-col gap-4 focus:outline-none"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 id="mark-duplicate-title" className="text-base font-semibold text-ink">
                    {tc('markDuplicateTitle')}
                  </h3>
                  <button
                    type="button"
                    aria-label={tc('markDuplicateCancel')}
                    disabled={isMarkingDuplicate}
                    onClick={() => setIsMarkDuplicateOpen(false)}
                    className="text-muted hover:text-ink cursor-pointer disabled:opacity-50"
                  >
                    <X size={18} />
                  </button>
                </div>
                <p className="text-sm text-ink-mid leading-5">
                  {tc('markDuplicateBody', { leadId: activeDuplicateOf })}
                </p>
                {markDuplicateError && (
                  <p role="alert" className="text-xs text-icon-red bg-danger-wash border border-danger/25 rounded-md px-3 py-2">
                    {markDuplicateError}
                  </p>
                )}
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isMarkingDuplicate}
                    onClick={() => setIsMarkDuplicateOpen(false)}
                    className="px-4 py-2 rounded-md border border-line-strong text-ink-mid text-sm font-medium hover:bg-surface-soft cursor-pointer disabled:opacity-50"
                  >
                    {tc('markDuplicateCancel')}
                  </button>
                  <button
                    type="button"
                    disabled={isMarkingDuplicate}
                    onClick={handleConfirmMarkDuplicate}
                    className="px-4 py-2 rounded-md bg-danger text-white text-sm font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
                  >
                    {isMarkingDuplicate ? tc('markingDuplicate') : tc('markDuplicateConfirm')}
                  </button>
                </div>
              </div>
            </div>
          </Portal>
        )}
        <label htmlFor="consent-farmer-id" className="text-[14px] font-medium text-ink-mid mb-1">
          {isFarmer ? tc('yourFaydaId') : tc('farmerFaydaId')} <span className="text-red-500">*</span>
        </label>
        {isVerified ? (
          <div className="w-full flex flex-col gap-3">
            <div className="w-full bg-surface-soft border border-line-strong rounded-md shadow-sm h-[42px] px-4 flex items-center justify-between">
              <span className="text-[14px] font-medium text-gray-700">{displayFaydaId}</span>
              <span className="text-xs text-brand-green-dark font-semibold flex items-center gap-1">
                <CheckCircle2 size={14} /> {isApproved ? tc('verified') : tc('approved')}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={18} className="text-brand-green shrink-0" fill="var(--color-brand-green)" color="white" />
                {isApproved && farmerDetails?.requested_data_fields && farmerDetails.requested_data_fields.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsConsentModalOpen(true)}
                    className="text-[14px] font-bold text-brand-green leading-[20px] hover:underline cursor-pointer focus:outline-none"
                  >
                    {tc('viewDetails')}
                  </button>
                )}
                <span className="text-[13px] font-medium text-muted">
                  {isApproved
                    ? consentDate
                      ? tc('providedOn', { date: consentDate })
                      : farmerDetails?.validity_from
                        ? tc('validUntil', { date: farmerDetails.validity_to || tc('expiry') })
                        : tc('verifiedViaRegistry')
                    : tc('approvedFetchBelow')}
                </span>
              </div>
            </div>

            {/* Bottom Redo Action Footer */}
            <div className="w-full pt-3 mt-1 border-t border-gray-100 flex items-center justify-between">
              <span className="text-sm text-gray-500">
                {isApproved ? tc('needUpdate') : tc('needDifferentId')}
              </span>
              <button
                type="button"
                onClick={() => setIsRedoingConsent(true)}
                disabled={isLeadFrozen}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 font-bold text-xs rounded-lg shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <RotateCcw size={13} />
                <span className='font-medium'>{isApproved ? tc('redo') : tc('restart')}</span>

              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3 w-full">
            {isRedoingConsent && isApproved && (
              <div className="flex items-center justify-between p-2.5 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-800 mb-1">
                <span>{tc('reauthorizing')}</span>
                {canKeepConsent && (
                  <button
                    type="button"
                    onClick={() => setIsRedoingConsent(false)}
                    className="font-bold underline text-blue-900 hover:text-blue-700"
                  >
                    {tc('cancelKeep')}
                  </button>
                )}
              </div>
            )}
            <div className="flex flex-col gap-3 w-full max-w-2xl">
              <div className="flex flex-col sm:flex-row gap-3 w-full">
                <input
                  id="consent-farmer-id"
                  type="text"
                  value={farmerId}
                  readOnly={!!ownFaydaId || isLeadFrozen}
                  onChange={(e) => dispatch(setFarmerId(e.target.value))}
                  placeholder={isFarmer ? tc('enterFaydaId') : tc('searchPlaceholder')}
                  className="flex w-full items-center justify-between rounded-lg border px-4 py-3 text-sm shadow-sm transition-all focus:outline-none focus-visible:ring-[0.02rem] focus-visible:ring-green-600 focus-visible:ring-offset-0 border-gray-200 hover:border-green-600 bg-white ring-1 ring-green-600/15 read-only:bg-gray-50 read-only:text-gray-600"
                />
                {!isFarmer && (
                <button
                  type="button"
                  onClick={() => {
                    if (farmerId?.trim()) {
                      dispatch(searchFarmerThunk(farmerId.trim()));
                    }
                  }}
                  disabled={isLeadFrozen || !farmerId?.trim() || isLoadingConsent || isSearchingFarmer}
                  className="w-full sm:w-auto h-[44px] min-h-[42px] px-6 rounded-md border border-brand-green text-[15px] font-bold text-brand-green hover:bg-brand-wash transition-colors bg-white shadow-sm flex items-center justify-center shrink-0 disabled:opacity-50"
                >
                  {isSearchingFarmer ? tc('searching') : tc('search')}
                </button>
                )}
              </div>
              {!isFarmer && searchedFarmer?.firstName && (
                <div className="text-[13px] text-green-600 font-medium bg-brand-wash border border-brand-tint rounded px-3 py-1.5 w-full break-all">
                  {isFarmer ? tc('matched') : tc('farmerPrefix')}{searchedFarmer.firstName} {searchedFarmer.lastName} ({searchedFarmer.phoneNumber})
                </div>
              )}
              {!isFarmer && searchedFarmer?.locationWarning && (
                <div
                  role="alert"
                  className="text-[13px] text-amber-800 font-medium bg-amber-50 border border-amber-200 rounded px-3 py-1.5 w-full break-words [overflow-wrap:anywhere]"
                >
                  {known(searchedFarmer.locationWarning.message)}
                  <div className="font-normal">
                    {tc('areas', {
                      farmerArea: searchedFarmer.locationWarning.farmerArea || tc('unknownArea'),
                      agentArea: searchedFarmer.locationWarning.agentArea || tc('unknownArea'),
                    })}
                  </div>
                </div>
              )}
            </div>
            {canRequestConsent && !isLeadFrozen && (
              <>
                <ConsentRequestOptions
                  isFarmer={isFarmer}
                  evidence={activeEvidence}
                  onEvidenceChange={handleEvidenceChange}
                  onSelectionChange={setConsentOptions}
                  onMetadataStatusChange={({ isReady }) => setIsOptionsReady(isReady)}
                />
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={
                    !isOptionsReady ||
                    isLoadingConsent ||
                    isSearchingFarmer ||
                    consentOptions.consent_reason_id === undefined ||
                    hasEmptySpecificSelection
                  }
                  className="w-full xl:w-auto xl:self-end px-6 h-[42px] rounded-md bg-brand-green text-[15px] font-bold text-white hover:bg-brand-green-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm flex items-center justify-center"
                >
                  <span className='font-semibold'>{isLoadingConsent ? tc('sending') : tc('submitRequest')}</span>

                </button>
              </>
            )}
            {(consentError || searchError) && (
              <div role="alert" aria-live="assertive" className="flex items-start gap-2 w-full mt-1 bg-danger-wash text-danger-ink p-3 rounded-md border border-danger-line">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <p className="text-[14px] font-medium leading-[20px]">{known(consentError || searchError || '')}</p>
              </div>
            )}
          </div>
        )}
      </div>

      <OTPVerificationModal
        isOpen={isOtpModalOpen}
        onClose={() => {
          setIsOtpModalOpen(false);
          if (canKeepConsent) setIsRedoingConsent(false);
        }}
        farmerId={farmerId}
        maskedPhone={maskedPhone}
        onResend={resendOtp}
        leadId={leadId}
        audience={audience}
        evidence={activeEvidence}
        onVerified={() => {
          setEvidenceState(undefined);
          setIsRedoingConsent(false);
        }}
      />

      <ConsentDetailsModal
        isOpen={isConsentModalOpen}
        onClose={() => setIsConsentModalOpen(false)}
        requestedDataFields={farmerDetails?.requested_data_fields ?? []}
        purpose={farmerDetails?.purpose}
        validityFrom={farmerDetails?.validity_from}
        validityTo={farmerDetails?.validity_to}
        registryView={farmerDetails?.registryView}
      />
    </section>
  );
}
