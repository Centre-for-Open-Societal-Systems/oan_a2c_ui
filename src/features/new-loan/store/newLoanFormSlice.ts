// eslint-disable-next-line boundaries/dependencies -- TODO (2026-08-23): needs to be fixed later; hiding for now as this existed before our changes
import { loanService, type LoanApplicationSummary } from '@/features/loans/api/loan.service';
// eslint-disable-next-line boundaries/dependencies -- TODO (2026-08-23): needs to be fixed later; hiding for now as this existed before our changes
import { consentService } from '@/features/consent/api/consent.service';
import type { VerifyOtpResponse } from '@/lib/api/api.schemas';
import { getCatalogBank } from '@/lib/api/catalogApi';
import { extractFieldErrors } from '@/lib/api/fetchApi';
import { formatTenure } from '@/lib/format/loanTerms';
import { logger } from '@/lib/logger';
import { normalizeLeadId } from '@/lib/utils';
import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '../../../store';

// Highest reachable form step (steps 1–3); step 4 is the post-submit success view.
const MAX_FORM_STEP = 3;

interface ConsentRequestData {
  consent_request: string;
  transaction_id?: string;
  masked_phone?: string;
}

interface SupportingDoc {
  file_id: string;
  file_name: string;
  document_type: string;
  is_verified?: boolean;
}

interface LoanFormState {
  currentStep: number;
  leadId: string | null;
  applicationId: string | null;
  lenderName: string | null;
  submittedAt: string | null;
  consentRequestData: ConsentRequestData | null;
  otpVerified: boolean;
  uploadedDocuments: Record<string, unknown>;
  formData: Record<string, string>;
  loadedSteps: Record<number, boolean>;
  supportingDocs: SupportingDoc[];

  // API loading states
  loadingStates: {
    createApp: boolean;
    sendOtp: boolean;
    verifyOtp: boolean;
    uploadDoc: boolean;
    submitApp: boolean;
    fetchApp: boolean;
  };
  errors: Record<string, string | null>;
}

const loadInitialState = (): LoanFormState => {
  if (typeof window !== 'undefined') {
    const saved = sessionStorage.getItem('loan_form_state');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return {
          ...parsed,
          lenderName: typeof parsed.lenderName === 'string' ? parsed.lenderName : null,
          submittedAt: typeof parsed.submittedAt === 'string' ? parsed.submittedAt : null,
          // Never trust a persisted consent/OTP state — always re-verify after a reload.
          consentRequestData: null,
          otpVerified: false,
          loadingStates: { createApp: false, sendOtp: false, verifyOtp: false, uploadDoc: false, submitApp: false, fetchApp: false },
          errors: {},
          loadedSteps: parsed.loadedSteps || {},
          supportingDocs: parsed.supportingDocs || []
        };
      } catch {
        logger.error('Failed to parse saved loan form state');
      }
    }
  }
  return {
    currentStep: 1,
    leadId: null,
    applicationId: null,
    lenderName: null,
    submittedAt: null,
    consentRequestData: null,
    otpVerified: false,
    uploadedDocuments: {},
    formData: {},
    loadedSteps: {},
    supportingDocs: [],
    loadingStates: { createApp: false, sendOtp: false, verifyOtp: false, uploadDoc: false, submitApp: false, fetchApp: false },
    errors: {},
  };
};

const initialState: LoanFormState = loadInitialState();

// --- ASYNC THUNKS ---

export const createLoanApplicationAPI = createAsyncThunk(
  'loanForm/createApplication',
  async (leadId: string, { rejectWithValue }) => {
    try {
      const response = await loanService.createLoanApplication(leadId);
      const appId = response?.data?.application_id;
      if (!appId) throw new Error('No Application ID returned');
      return appId;
    } catch (err) {
      // Always a string: the `rejected` reducer assigns this straight into
      // `errors.createApp`, which is typed `string | null`. A duplicate lead
      // surfaces here as the backend's own "Loan application already exists for
      // this lead" message — it does not identify the existing application, so
      // there is nothing extra to hand the caller.
      // A farmer profile missing its first or last name comes back as one message
      // per field; show them all rather than only the first.
      const fieldMessages = Object.values(extractFieldErrors(err));
      if (fieldMessages.length > 0) return rejectWithValue(fieldMessages.join(' '));
      const error = err as Error;
      return rejectWithValue(error.message || 'Failed to create application');
    }
  }
);

export const createAndVerifyLoanApplicationThunk = createAsyncThunk<
  string,
  string,
  { state: RootState }
>(
  'loanForm/createAndVerifyLoanApplication',
  async (leadId: string, { dispatch, rejectWithValue }) => {
    try {
      const appId = await dispatch(createLoanApplicationAPI(leadId)).unwrap();
      dispatch(setApplicationId(appId));
      return appId;
    } catch (err) {
      const msg = err instanceof Error ? err.message : (typeof err === 'string' ? err : 'Failed to create and verify loan application');
      return rejectWithValue(msg);
    }
  }
);

function buildHydratedFormData(
  fullProfile: Awaited<ReturnType<typeof loanService.getFullProfile>>['data'] | null,
  application?: LoanApplicationSummary
): Record<string, string> {
  const amount = fullProfile?.loan_amount ?? application?.loan_amount;
  const tenureMonths = fullProfile?.tenure_months ?? application?.tenure_months;
  const duration = fullProfile?.duration || (tenureMonths != null ? formatTenure(tenureMonths) : undefined);
  const hydratedFormData: Record<string, string> = {};
  const candidates: Record<string, string | undefined | null> = {
    firstName: fullProfile?.first_name || application?.first_name,
    lastName: fullProfile?.last_name || application?.last_name,
    loanType: fullProfile?.loan_type || application?.loan_type,
    purpose: fullProfile?.loan_reason,
    requestedAmount: amount != null ? String(amount) : undefined,
    duration,
    mobilePhone: fullProfile?.phone_number || application?.phone_number,
    region: application?.region,
  };
  for (const [key, val] of Object.entries(candidates)) {
    if (val) hydratedFormData[key] = val;
  }
  return hydratedFormData;
}

export const fetchLoanApplicationAPI = createAsyncThunk<
  LoanApplicationSummary & { lenderName: string | null; hydratedFormData?: Record<string, string> },
  string,
  { state: RootState }
>(
  'loanForm/fetchApplication',
  async (leadId: string, { getState, rejectWithValue }) => {
    try {
      const cleanLeadId = normalizeLeadId(leadId);
      const application = await loanService.findApplicationByLeadId(cleanLeadId);
      let lenderName: string | null = null;

      if (application.bank) {
        try {
          const bank = await getCatalogBank(application.bank);
          lenderName = bank.data.brand_name?.trim() || bank.data.bank_name;
        } catch (error) {
          logger.error('Failed to resolve the application bank name:', error);
        }
      }

      let fullProfile: Awaited<ReturnType<typeof loanService.getFullProfile>>['data'] | null = null;
      if (application.application_id && (!getState().loanForm.formData.purpose || !getState().loanForm.formData.duration)) {
        try {
          const profileRes = await loanService.getFullProfile(application.application_id);
          fullProfile = profileRes?.data ?? null;
        } catch (error) {
          logger.error('Failed to hydrate loan application profile:', error);
        }
      }

      return {
        ...application,
        lenderName,
        hydratedFormData: buildHydratedFormData(fullProfile, application),
      };
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Failed to fetch application');
    }
  }
);

export const nextStepAPI = createAsyncThunk<number, void, { state: RootState }>(
  'loanForm/nextStep',
  async (_, { getState, rejectWithValue }) => {
    const state = getState();
    const { currentStep, applicationId } = state.loanForm;
    const nextStepVal = currentStep + 1;
    if (nextStepVal > MAX_FORM_STEP) return currentStep;

    try {
      if (applicationId) {
        await loanService.updateLoanStep(applicationId, nextStepVal);
      }
      return nextStepVal;
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Failed to update step');
    }
  }
);

export const prevStepAPI = createAsyncThunk<number, void, { state: RootState }>(
  'loanForm/prevStep',
  async (_, { getState, rejectWithValue }) => {
    const state = getState();
    const { currentStep, applicationId } = state.loanForm;
    const prevStepVal = currentStep - 1;
    if (prevStepVal < 1) return currentStep;

    try {
      if (applicationId) {
        await loanService.updateLoanStep(applicationId, prevStepVal);
      }
      return prevStepVal;
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Failed to update step');
    }
  }
);

export const setStepAPI = createAsyncThunk<number, number, { state: RootState }>(
  'loanForm/setStep',
  async (step: number, { getState, rejectWithValue }) => {
    const state = getState();
    const { applicationId } = state.loanForm;
    try {
      if (applicationId) {
        await loanService.updateLoanStep(applicationId, step);
      }
      return step;
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Failed to update step');
    }
  }
);

// POST /v1/consent/requests only creates the consent request; the consent form
// document is uploaded separately and persisted at submit time. Only farmerId /
// leadId are sent here, so the payload type is scoped to what the service accepts
// to avoid silently dropping any extra fields.
export const sendOtpAPI = createAsyncThunk(
  'loanForm/sendOtp',
  async (payload: { farmerId: string; leadId?: string }, { rejectWithValue }) => {
    try {
      const response = await consentService.createConsentRequest(payload);
      return response;
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Failed to send OTP');
    }
  }
);

export const verifyOtpAPI = createAsyncThunk<
  VerifyOtpResponse,
  { leadId?: string; otp_code: string },
  { state: RootState }
>(
  'loanForm/verifyOtp',
  async (payload, { getState, rejectWithValue }) => {
    try {
      const state = getState();
      const consentRequest = state.loanForm.consentRequestData?.consent_request;
      if (!consentRequest) {
        throw new Error('No active consent request found. Please request OTP again.');
      }
      const response = await consentService.verifyOtp({
        ...(payload.leadId ? { leadId: payload.leadId } : {}),
        consent_request: consentRequest,
        otp_code: payload.otp_code
      });
      return response;
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Failed to verify OTP');
    }
  }
);

export const uploadDocumentAPI = createAsyncThunk(
  'loanForm/uploadDocument',
  async (payload: { application_id: string; document_type: string; file: File }, { rejectWithValue }) => {
    try {
      const response = await loanService.uploadSupportingDocument(payload.application_id, payload.document_type, payload.file);
      return { document_type: payload.document_type, data: response };
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Failed to upload document');
    }
  }
);

export const submitApplicationAPI = createAsyncThunk<
  Awaited<ReturnType<typeof loanService.submitApplication>> & { hydratedFormData?: Record<string, string> },
  string,
  { state: RootState }
>(
  'loanForm/submitApplication',
  async (applicationId: string, { getState, rejectWithValue }) => {
    try {
      const response = await loanService.submitApplication(applicationId);
      const { formData } = getState().loanForm;
      let hydratedFormData: Record<string, string> | undefined;
      if (!formData.purpose || !formData.requestedAmount || !formData.duration) {
        try {
          const profileRes = await loanService.getFullProfile(applicationId);
          if (profileRes?.data) {
            hydratedFormData = buildHydratedFormData(profileRes.data);
          }
        } catch (error) {
          logger.error('Failed to hydrate submitted application profile:', error);
        }
      }
      return hydratedFormData ? { ...response, hydratedFormData } : response;
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Failed to submit application');
    }
  }
);

// --- SLICE ---

export const newLoanFormSlice = createSlice({
  name: 'loanForm',
  initialState,
  reducers: {
    setFormData: (state, action: PayloadAction<Record<string, string>>) => {
      state.formData = { ...state.formData, ...action.payload };
    },
    setApplicationId: (state, action: PayloadAction<string>) => {
      state.applicationId = action.payload;
    },
    setLeadId: (state, action: PayloadAction<string>) => {
      if (state.leadId !== action.payload) state.formData = {};
      state.leadId = action.payload;
    },
    setStep: (state, action: PayloadAction<number>) => {
      state.currentStep = action.payload;
    },
    nextStep: (state) => {
      if (state.currentStep < 3) {
        state.currentStep += 1;
      }
    },
    prevStep: (state) => {
      if (state.currentStep > 1) {
        state.currentStep -= 1;
      }
    },
    markStepLoaded: (state, action: PayloadAction<number>) => {
      state.loadedSteps[action.payload] = true;
    },
    setSupportingDocs: (state, action: PayloadAction<SupportingDoc[]>) => {
      state.supportingDocs = action.payload;
    },
    resetForm: () => {
      return {
        currentStep: 1,
        leadId: null,
        applicationId: null,
        lenderName: null,
        submittedAt: null,
        consentRequestData: null,
        otpVerified: false,
        uploadedDocuments: {},
        formData: {},
        loadedSteps: {},
        supportingDocs: [],
        loadingStates: { createApp: false, sendOtp: false, verifyOtp: false, uploadDoc: false, submitApp: false, fetchApp: false },
        errors: {}
      };
    },
    clearError: (state, action: PayloadAction<string>) => {
      state.errors[action.payload] = null;
    }
  },
  extraReducers: (builder) => {
    // createApplication
    builder.addCase(createLoanApplicationAPI.pending, (state) => { state.loadingStates.createApp = true; state.errors.createApp = null; });
    builder.addCase(createLoanApplicationAPI.fulfilled, (state, action) => {
      state.loadingStates.createApp = false;
      state.applicationId = action.payload;
    });
    builder.addCase(createLoanApplicationAPI.rejected, (state, action) => { state.loadingStates.createApp = false; state.errors.createApp = action.payload as string; });

    // fetchLoanApplicationAPI
    builder.addCase(fetchLoanApplicationAPI.pending, (state) => { state.loadingStates.fetchApp = true; state.errors.fetchApp = null; });
    builder.addCase(fetchLoanApplicationAPI.fulfilled, (state, action) => {
      state.loadingStates.fetchApp = false;
      if (action.payload) {
        const app = action.payload;
        state.applicationId = app.application_id || null;
        state.lenderName = app.lenderName;
        state.submittedAt = app.submitted_at || null;
        for (const [key, val] of Object.entries(app.hydratedFormData ?? {})) {
          if (!state.formData[key]) state.formData[key] = val;
        }
        if (app.step && typeof app.step === 'number') {
          state.currentStep = app.step;
        }
      } else {
        // Clear applicationId to avoid stale state from previous lead
        state.applicationId = null;
        state.lenderName = null;
        state.submittedAt = null;
        state.formData = {};
        state.currentStep = 1;
      }
    });
    builder.addCase(fetchLoanApplicationAPI.rejected, (state, action) => { state.loadingStates.fetchApp = false; state.errors.fetchApp = action.payload as string; });

    // nextStepAPI
    builder.addCase(nextStepAPI.fulfilled, (state, action) => {
      state.currentStep = action.payload;
    });

    // prevStepAPI
    builder.addCase(prevStepAPI.fulfilled, (state, action) => {
      state.currentStep = action.payload;
    });

    // setStepAPI
    builder.addCase(setStepAPI.fulfilled, (state, action) => {
      state.currentStep = action.payload;
    });

    // sendOtp
    builder.addCase(sendOtpAPI.pending, (state) => { state.loadingStates.sendOtp = true; state.errors.sendOtp = null; });
    builder.addCase(sendOtpAPI.fulfilled, (state, action) => {
      state.loadingStates.sendOtp = false;
      state.consentRequestData = action.payload as ConsentRequestData; // Usually contains the consent_request ID
    });
    builder.addCase(sendOtpAPI.rejected, (state, action) => { state.loadingStates.sendOtp = false; state.errors.sendOtp = action.payload as string; });

    // verifyOtp
    builder.addCase(verifyOtpAPI.pending, (state) => { state.loadingStates.verifyOtp = true; state.errors.verifyOtp = null; });
    builder.addCase(verifyOtpAPI.fulfilled, (state) => {
      state.loadingStates.verifyOtp = false;
      state.otpVerified = true;
    });
    builder.addCase(verifyOtpAPI.rejected, (state, action) => { state.loadingStates.verifyOtp = false; state.errors.verifyOtp = action.payload as string; });

    // uploadDoc
    builder.addCase(uploadDocumentAPI.pending, (state) => { state.loadingStates.uploadDoc = true; state.errors.uploadDoc = null; });
    builder.addCase(uploadDocumentAPI.fulfilled, (state, action) => {
      state.loadingStates.uploadDoc = false;
      state.uploadedDocuments[action.payload.document_type] = action.payload.data;
    });
    builder.addCase(uploadDocumentAPI.rejected, (state, action) => { state.loadingStates.uploadDoc = false; state.errors.uploadDoc = action.payload as string; });

    // submitApplication
    builder.addCase(submitApplicationAPI.pending, (state) => { state.loadingStates.submitApp = true; state.errors.submitApp = null; });
    builder.addCase(submitApplicationAPI.fulfilled, (state, action) => {
      state.loadingStates.submitApp = false;
      state.submittedAt = action.payload.data.submitted_at;
      for (const [key, val] of Object.entries(action.payload.hydratedFormData ?? {})) {
        if (!state.formData[key]) state.formData[key] = val;
      }
    });
    builder.addCase(submitApplicationAPI.rejected, (state, action) => { state.loadingStates.submitApp = false; state.errors.submitApp = action.payload as string; });
  }
});

export const {
  setFormData,
  setApplicationId,
  setLeadId,
  setStep,
  nextStep,
  prevStep,
  resetForm,
  clearError,
  markStepLoaded,
  setSupportingDocs
} = newLoanFormSlice.actions;

export const selectLoanFormState = (state: RootState) => state.loanForm;
export const selectLoanCurrentStep = (state: RootState) => state.loanForm.currentStep;
export const selectLoanLeadId = (state: RootState) => state.loanForm.leadId;

export const loanFormReducer = newLoanFormSlice.reducer;
