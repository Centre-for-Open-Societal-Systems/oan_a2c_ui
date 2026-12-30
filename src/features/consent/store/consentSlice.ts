import type { ConsentOtpSentResponse, FetchFarmerDataResponse, VerifyOtpResponse } from '@/lib/api/api.schemas';
import { ApiError } from '@/lib/api/fetchApi';
import type { RootState } from '@/store';
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { consentService, type ConsentRequestOptionsPayload } from '../api/consent.service';
import { isConsentApproved } from '../utils/isConsentApproved';
import { logger } from '@/lib/logger';
// eslint-disable-next-line boundaries/dependencies -- TODO (2026-08-23): needs to be fixed later; hiding for now as this existed before our changes
import { clearForm, initializeLead } from '@/features/new-lead/store/actions';
// eslint-disable-next-line boundaries/dependencies -- TODO (2026-08-23): needs to be fixed later; hiding for now as this existed before our changes
import { fetchLeadDetailsThunk } from '@/features/new-lead/store/farmerSlice';
// eslint-disable-next-line boundaries/dependencies -- TODO (2026-08-23): needs to be fixed later; hiding for now as this existed before our changes
import { formatConsentDate } from '@/features/new-lead/store/helpers';

// The steps follow the Consent Manager: a consent request is opened (OTP sent),
// the farmer's OTP approves the consent, then the farmer's registry data is
// fetched under it. `isOtpVerified` means the consent is approved; `consentDate`
// is set once the data has been fetched, which completes the flow.
export interface VerifyOtpRejectedPayload {
  message: string;
  otpAttemptsLeft?: number | null;
  otpSendsLeft?: number | null;
  locked?: boolean;
  leadRejected?: boolean;
}

interface ConsentState {
  isLoadingConsent: boolean;
  consentError: string | null;
  isVerifyingOtp: boolean;
  isOtpVerified: boolean;
  isSubmittingConsent: boolean;
  consentRequestId: string | null;
  consentDate: string | null;
  /** Remaining OTP verification attempts reported by OpenG2P via the backend. */
  otpAttemptsLeft: number | null;
  /** Resends the backend still allows on this consent request; null when not reported. */
  otpSendsLeft: number | null;
  /** True when the backend closed the consent request after exhausting OTP attempts. */
  isOtpLocked: boolean;
  /** True when the backend rejected the lead due to OTP verification failure. */
  leadRejectedOnOtp: boolean;
  /** The consent request the signed PDF has already gone to the Consent Manager for. */
  evidenceUploadedFor: string | null;
  /** Lead status returned by verification after farmer data is fetched. */
  verifiedLeadStatus: string | null;
  /** Other open lead referenced during duplicate detection on verification. */
  duplicateOf: string | null;
  /** True when another open lead for the same farmer has an active loan application. */
  possibleDuplicate: boolean;
  /** Possible-duplicate warning returned when the other open lead already has a loan application. */
  duplicateWarning: string | null;
}

const initialState: ConsentState = {
  isLoadingConsent: false,
  consentError: null,
  isVerifyingOtp: false,
  isOtpVerified: false,
  isSubmittingConsent: false,
  consentRequestId: null,
  consentDate: null,
  otpAttemptsLeft: null,
  otpSendsLeft: null,
  isOtpLocked: false,
  leadRejectedOnOtp: false,
  evidenceUploadedFor: null,
  verifiedLeadStatus: null,
  duplicateOf: null,
  possibleDuplicate: false,
  duplicateWarning: null,
};

export const createConsentRequestThunk = createAsyncThunk<
  ConsentOtpSentResponse & { isEvidenceUploaded: boolean },
  {
    farmerId: string;
    leadId?: string | undefined;
    evidence?: { filename: string; content_base64: string } | undefined;
  } & ConsentRequestOptionsPayload
>(
  'consent/createConsentRequest',
  async (payload, { dispatch, rejectWithValue }) => {
    try {
      // Clear legacy consent state when starting a fresh OTP flow (e.g. Redo Consent)
      dispatch({
        type: 'farmer/updateFarmerDetails',
        payload: {
          consent_request_status: undefined,
          consent_request_otp_verified: false,
          consent_request_data_fetched: false,
          consent_request_name: undefined,
          farmer_profile_created: false,
          websub_delivered_at: undefined,
          validity_from: undefined,
          validity_to: undefined,
          purpose: undefined,
          consent_type: undefined,
          requested_data_fields: undefined,
        }
      });
      const { evidence, ...request } = payload;
      const response = await consentService.createConsentRequest(request);
      let isEvidenceUploaded = false;
      if (evidence) {
        // The OTP is already on its way, so a failed upload does not fail the request: verifying retries it.
        try {
          await consentService.uploadEvidence({ consent_request: response.consent_request, ...evidence });
          isEvidenceUploaded = true;
        } catch (error) {
          logger.error('Failed to upload consent evidence after requesting the OTP', error);
        }
      }
      return { ...response, isEvidenceUploaded };
    } catch (error) {
      return rejectWithValue(error instanceof Error ? error.message : 'Unknown Cause: Failed to request consent');
    }
  }
);

function formatOtpVerifyError(error: unknown): string {
  if (error instanceof ApiError && error.responseData && typeof error.responseData === 'object') {
    const body = error.responseData as { code?: unknown; details?: unknown };
    const code = typeof body.code === 'string' ? body.code : undefined;
    const details =
      body.details && typeof body.details === 'object'
        ? (body.details as Record<string, unknown>)
        : undefined;
    const errorCode = typeof details?.error_code === 'string' ? details.error_code : undefined;
    const attemptsLeft =
      typeof details?.otp_attempts_left === 'number' ? details.otp_attempts_left : undefined;

    if (
      code === 'OTP_VERIFICATION_FAILED' ||
      errorCode === 'too_many_attempts' ||
      errorCode === 'otp_failure_limit_reached' ||
      details?.consent_request_status === 'Failed' ||
      attemptsLeft === 0
    ) {
      return 'Too many incorrect attempts. Consent could not be verified.';
    }
    if (errorCode === 'otp_expired') {
      return 'This code has expired. Request a new code.';
    }
    if (code === 'OTP_INVALID' || errorCode === 'otp_invalid') {
      if (attemptsLeft === 1) return 'Incorrect code. 1 attempt left.';
      if (attemptsLeft !== undefined && attemptsLeft > 1) {
        return `Incorrect code. ${attemptsLeft} attempts left.`;
      }
      return 'Incorrect code. Please try again.';
    }
    return 'Verification failed. Please try again.';
  }
  if (error instanceof Error && error.message === 'No active consent request found. Please request OTP again.') {
    return error.message;
  }
  return 'Verification failed. Please try again.';
}

export const verifyOtpThunk = createAsyncThunk<
  VerifyOtpResponse,
  { otp_code: string; leadId?: string | undefined; evidence?: { filename: string; content_base64: string } | undefined },
  { state: RootState; rejectValue: VerifyOtpRejectedPayload }
>(
  'consent/verifyOtp',
  async (payload, { getState, rejectWithValue }) => {
    try {
      const state = getState();
      const consentRequestId = state.consent.consentRequestId;
      if (!consentRequestId) {
        throw new Error('No active consent request found. Please request OTP again.');
      }
      // The Consent Manager takes evidence only while the request is still pending, so before the code is verified.
      if (payload.evidence && state.consent.evidenceUploadedFor !== consentRequestId) {
        await consentService.uploadEvidence({ consent_request: consentRequestId, ...payload.evidence });
      }
      return await consentService.verifyOtp({
        leadId: payload.leadId,
        consent_request: consentRequestId,
        otp_code: payload.otp_code
      });
    } catch (error) {
      const message = formatOtpVerifyError(error);
      if (error instanceof ApiError && error.responseData && typeof error.responseData === 'object') {
        const body = error.responseData as { code?: unknown; details?: unknown };
        const details = body.details && typeof body.details === 'object'
          ? (body.details as Record<string, unknown>)
          : undefined;
        const errorCode = typeof details?.error_code === 'string' ? details.error_code : undefined;
        const attemptsLeft = typeof details?.otp_attempts_left === 'number'
          ? details.otp_attempts_left
          : undefined;
        const locked =
          body.code === 'OTP_VERIFICATION_FAILED' ||
          errorCode === 'too_many_attempts' ||
          errorCode === 'otp_failure_limit_reached' ||
          details?.consent_request_status === 'Failed' ||
          attemptsLeft === 0;
        const leadRejected = details?.lead_rejected === true;
        return rejectWithValue({
          message,
          ...(attemptsLeft !== undefined ? { otpAttemptsLeft: attemptsLeft } : {}),
          ...(typeof details?.otp_sends_left === 'number' ? { otpSendsLeft: details.otp_sends_left } : {}),
          locked,
          leadRejected,
        });
      }
      return rejectWithValue({ message });
    }
  }
);

export const resendOtpThunk = createAsyncThunk<
  ConsentOtpSentResponse,
  { leadId?: string | undefined },
  { state: RootState }
>(
  'consent/resendOtp',
  async (payload, { getState, rejectWithValue }) => {
    try {
      const consentRequestId = getState().consent.consentRequestId;
      if (!consentRequestId) {
        throw new Error('No active consent request found. Please request OTP again.');
      }
      return await consentService.resendOtp({ leadId: payload.leadId, consent_request: consentRequestId });
    } catch (error) {
      return rejectWithValue(error instanceof Error ? error.message : 'Unknown Cause: Failed to resend OTP');
    }
  }
);

export const fetchFarmerDataThunk = createAsyncThunk<
  FetchFarmerDataResponse,
  {
    leadId?: string | undefined;
  },
  { state: RootState }
>(
  'consent/fetchFarmerData',
  async (payload, { getState, dispatch, rejectWithValue, signal }) => {
    // Registered before the fetchFarmerData call starts (not after it resolves) so
    // an abort fired while that request is still in flight isn't missed — the
    // polling dispatch below has its own AbortController, independent of this
    // thunk's `signal`, so this is what wires them together on unmount.
    let pollingRequest: { abort: (reason?: string) => void; unwrap: () => Promise<unknown> } | null = null;
    const abortPolling = () => pollingRequest?.abort();
    signal.addEventListener('abort', abortPolling);

    try {
      const state = getState();
      const consentRequestId = state.consent.consentRequestId;

      if (!consentRequestId) {
        throw new Error('Missing active consent request.');
      }

      const response = await consentService.fetchFarmerData({
        lead_id: payload.leadId,
        consent_request: consentRequestId,
      });

      if (response?.lead_status || typeof response?.is_terminal === 'boolean' || response?.duplicate_of) {
        dispatch({
          type: 'newLead/setLeadVerificationOutcome',
          payload: {
            status: response.lead_status ?? undefined,
            isTerminal: typeof response.is_terminal === 'boolean' ? response.is_terminal : undefined,
            duplicateOf: response.duplicate_of ?? undefined,
          },
        });
      }

      if (signal.aborted) {
        // Cancelled while fetchFarmerData itself was still in flight — don't start polling.
        throw new DOMException('Aborted', 'AbortError');
      }

      pollingRequest = dispatch(fetchLeadDetailsThunk({ leadId: payload.leadId, shouldPoll: true }));
      // .unwrap() so a demographic-sync failure (or an abort) rejects this thunk
      // instead of being silently discarded — without it, fetchFarmerDataThunk
      // always resolved as "success" even when the sync polling failed.
      await pollingRequest.unwrap();
      return response;
    } catch (error) {
      // unwrap() throws the raw rejectWithValue payload (often a plain string),
      // not always an Error instance — fall back to it, then to a SerializedError's
      // .message, before the generic message.
      const message =
        error instanceof Error ? error.message
          : typeof error === 'string' ? error
            : (error as { message?: string } | undefined)?.message ?? "Failed to fetch the farmer's data";
      return rejectWithValue(message);
    } finally {
      signal.removeEventListener('abort', abortPolling);
    }
  }
);

const consentSlice = createSlice({
  name: 'consent',
  initialState,
  reducers: {
    clearConsentState() {
      return initialState;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(createConsentRequestThunk.pending, (state) => {
        state.isLoadingConsent = true;
        state.consentError = null;
        state.consentDate = null;
        state.isOtpVerified = false;
        state.isSubmittingConsent = false;
        state.otpAttemptsLeft = null;
        state.otpSendsLeft = null;
        state.isOtpLocked = false;
        state.leadRejectedOnOtp = false;
        state.verifiedLeadStatus = null;
        state.duplicateOf = null;
        state.possibleDuplicate = false;
        state.duplicateWarning = null;
      })
      .addCase(createConsentRequestThunk.fulfilled, (state, action) => {
        state.isLoadingConsent = false;
        state.consentRequestId = action.payload.consent_request;
        state.otpAttemptsLeft = action.payload.otp_attempts_left ?? null;
        state.otpSendsLeft = action.payload.otp_sends_left ?? null;
        state.isOtpLocked = false;
        state.leadRejectedOnOtp = false;
        state.evidenceUploadedFor = action.payload.isEvidenceUploaded ? action.payload.consent_request : null;
      })
      .addCase(createConsentRequestThunk.rejected, (state, action) => {
        state.isLoadingConsent = false;
        state.consentError = action.payload as string;
      })
      .addCase(verifyOtpThunk.pending, (state) => {
        state.isVerifyingOtp = true;
        state.consentError = null;
      })
      .addCase(verifyOtpThunk.fulfilled, (state) => {
        state.isVerifyingOtp = false;
        state.isOtpVerified = true;
        state.consentError = null;
        state.otpAttemptsLeft = null;
        state.otpSendsLeft = null;
        state.isOtpLocked = false;
        state.leadRejectedOnOtp = false;
        state.verifiedLeadStatus = null;
        state.duplicateOf = null;
        state.possibleDuplicate = false;
        state.duplicateWarning = null;
      })
      .addCase(verifyOtpThunk.rejected, (state, action) => {
        state.isVerifyingOtp = false;
        const payload = action.payload;
        if (payload && typeof payload === 'object') {
          state.consentError = payload.message;
          if (payload.otpAttemptsLeft !== undefined) {
            state.otpAttemptsLeft = payload.otpAttemptsLeft;
          }
          if (payload.otpSendsLeft !== undefined) {
            state.otpSendsLeft = payload.otpSendsLeft;
          }
          state.isOtpLocked = payload.locked === true;
          state.leadRejectedOnOtp = payload.leadRejected === true;
        } else {
          state.consentError = (action.error?.message || 'Verification failed. Please try again.');
        }
      })
      .addCase(resendOtpThunk.fulfilled, (state, action) => {
        state.consentError = null;
        if (action.payload.otp_attempts_left !== undefined) {
          state.otpAttemptsLeft = action.payload.otp_attempts_left ?? null;
        }
        state.otpSendsLeft = action.payload.otp_sends_left ?? null;
        state.isOtpLocked = false;
        state.leadRejectedOnOtp = false;
        state.verifiedLeadStatus = null;
        state.duplicateOf = null;
        state.possibleDuplicate = false;
        state.duplicateWarning = null;
      })
      .addCase(resendOtpThunk.rejected, (state, action) => {
        state.consentError = action.payload as string;
      })
      .addCase(fetchFarmerDataThunk.pending, (state) => {
        state.isSubmittingConsent = true;
        state.consentError = null;
        state.verifiedLeadStatus = null;
        state.duplicateOf = null;
        state.possibleDuplicate = false;
        state.duplicateWarning = null;
      })
      .addCase(fetchFarmerDataThunk.fulfilled, (state, action) => {
        state.isSubmittingConsent = false;
        state.consentDate = formatConsentDate();
        state.verifiedLeadStatus = action.payload?.lead_status ?? null;
        state.duplicateOf = action.payload?.duplicate_of ?? null;
        state.possibleDuplicate = action.payload?.possible_duplicate === true;
        state.duplicateWarning = action.payload?.warning ?? null;
      })
      .addCase(fetchFarmerDataThunk.rejected, (state, action) => {
        state.isSubmittingConsent = false;
        state.consentError = action.payload as string;
      })
      .addCase(fetchLeadDetailsThunk.fulfilled, (state, action) => {
        const isApproved = isConsentApproved(action.payload, state.consentDate);

        if (isApproved) {
          state.isOtpVerified = true;
          state.consentDate =
            action.payload.websub_delivered_at ||
            action.payload.validity_from ||
            state.consentDate ||
            formatConsentDate();
          if (action.payload.consent_request_name) {
            state.consentRequestId = action.payload.consent_request_name;
          }
        } else if (action.payload.consent_request_otp_verified === true) {
          state.isOtpVerified = true;
          state.consentDate = null;
          if (action.payload.consent_request_name) {
            state.consentRequestId = action.payload.consent_request_name;
          }
        } else if (action.payload.farmer_profile_created === false) {
          state.isOtpVerified = false;
          state.consentDate = null;
          state.consentRequestId = null;
          state.isVerifyingOtp = false;
          state.isSubmittingConsent = false;
        }
      })
      .addCase(fetchLeadDetailsThunk.rejected, (state, action) => {
        if (action.payload === 'Demographic sync failed. Please request a new OTP and re-submit the consent.') {
          state.isOtpVerified = false;
          state.consentDate = null;
          state.consentRequestId = null;
          state.consentError = action.payload as string;
        }
      })
      .addCase(initializeLead, (state, action) => {
        const payload = action.payload ?? {};
        state.consentDate = payload.consentDate || null;
        state.consentRequestId = payload.consentRequestId ?? null;
        state.isLoadingConsent = false;
        state.consentError = null;
        state.isVerifyingOtp = false;
        state.isOtpVerified = false;
        state.isSubmittingConsent = false;
        state.otpAttemptsLeft = null;
        state.otpSendsLeft = null;
        state.isOtpLocked = false;
        state.leadRejectedOnOtp = false;
        state.verifiedLeadStatus = null;
        state.duplicateOf = null;
        state.possibleDuplicate = false;
        state.duplicateWarning = null;
      })
      .addCase(clearForm, () => {
        return initialState;
      });
  }
});

export const { clearConsentState } = consentSlice.actions;

export const selectConsentState = (state: RootState) => state.consent;

export const consentReducer = consentSlice.reducer;

/**
 * Who is driving the consent flow.
 *
 * The mechanics are identical either way — same endpoints, same thunks, same
 * lead anchor — so this only selects wording. A Development Agent is collecting
 * consent *from* a farmer who is sitting with them; a farmer on the marketplace
 * is giving it for themselves, and second-person copy about "the farmer" reads
 * as if it were about someone else.
 */
export type ConsentAudience = 'agent' | 'farmer';
