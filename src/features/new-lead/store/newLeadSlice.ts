import type { LoanDetailsAPI } from '../api/newLead.service';
import type { AddCreditInfoResponse, CreditInfoAPI } from '@/lib/api/api.schemas';
import { ApiError, extractFieldErrors } from '@/lib/api/fetchApi';
import { normalizeLeadId } from '@/lib/utils';
import type { RootState } from '@/store';
import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import {
    AddActivityNoteResponse,
    CreateLeadResponse, GetActivitiesResponse, GetCallDetailsResponse, GetLeadMetadataResponse, newLeadService,
    SpecificLeadAPI, UpdateLeadStatusResponse
} from '../api/newLead.service';
import { createLeadSchema } from '../schemas/lead.schema';
import { clearForm, initializeLead } from './actions';
import { fetchAssignmentInfoThunk, setHeldAssignment } from './assignmentSlice';
import { fetchLeadDetailsThunk } from './farmerSlice';
import { formatTiming } from './helpers';
import { scheduleVisitThunk } from './visitSlice';




// The lead phone field has no country-code selector (see lead.schema.ts) —
// every lead created through this form is assumed Ethiopian.
const LEAD_PHONE_COUNTRY_CODE = '+251';

export interface CreditInfo {
  id: string;
  /** The A2C Loan Product id, when the entry has one. */
  productId?: string;
  /** The loan type (the product's category) — the fallback label without a product. */
  type: string;
  amount: string;
  purpose: string;
}

export interface CallDetail {
  id: string;
  status: string;
  timing: string;
  receivedAt?: string | undefined;
  voiceNoteUrl?: string | undefined;
}

export interface Activity {
  id: string;
  author: string;
  type: string;
  title?: string;
  content: string;
  timestamp: string;
}

export interface LoanApplicationAuditEvent {
  id: string;
  loanDetails: LoanDetailsAPI | null;
  loanApplication: string;
  externalId: string | null;
  applicationIdMismatch: boolean;
  leadApplicationIds: string[];
  leadExternalIds: string[];
  bankCode: string;
  bankName: string;
  statusLabel: string;
  eventType: string;
  eventTitle: string;
  description: string;
  creation: string;
  owner: string | null;
}

export interface NewLeadDraft {
  firstName: string;
  lastName: string;
  location: string;
  phoneNumber: string;
  email: string;
}

interface NewLeadState {
  activeLeadId: string | null;
  leadSource: string;
  leadStatus: string;
  leadSourcesOptions: string[];
  leadStatusesOptions: string[];
  loanTypesOptions: string[];
  creditInfo: CreditInfo[];
  callDetails: CallDetail[];
  activities: Activity[];
  loanApplicationAudit: LoanApplicationAuditEvent[];
  isSubmitting: boolean;
  draft: NewLeadDraft;
  leadPhoneNumber: string;
  leadFirstName: string;
  leadLastName: string;
  verificationBlocked: boolean;
  duplicateOf: string | null;
  isTerminal: boolean | null;
}

const getInitialDraft = (): NewLeadDraft => ({
  firstName: '',
  lastName: '',
  location: '',
  phoneNumber: '',
  email: '',
});

const getInitialState = (): NewLeadState => ({
  activeLeadId: null,
  leadSource: '',
  leadStatus: '',
  leadSourcesOptions: [],
  leadStatusesOptions: [],
  loanTypesOptions: [],
  creditInfo: [],
  callDetails: [],
  activities: [],
  loanApplicationAudit: [],
  isSubmitting: false,
  draft: getInitialDraft(),
  leadPhoneNumber: '',
  leadFirstName: '',
  leadLastName: '',
  verificationBlocked: false,
  duplicateOf: null,
  isTerminal: null,
});

const initialState: NewLeadState = getInitialState();

export const fetchLeadMetadataThunk = createAsyncThunk<
  GetLeadMetadataResponse | null,
  void
>(
  'newLead/fetchMetadata',
  async (_, { getState, rejectWithValue }) => {
    const state = getState() as RootState;
    if (
      state.newLead.leadSourcesOptions?.length > 0 &&
      state.newLead.leadStatusesOptions?.length > 0
    ) {
      return null;
    }
    try {
      return await newLeadService.getLeadMetadata();
    } catch (error) {
      return rejectWithValue(error instanceof Error ? error.message : 'Unknown Cause: Failed to fetch lead metadata');
    }
  }
);

export const fetchCallDetailsThunk = createAsyncThunk<
  GetCallDetailsResponse,
  string
>(
  'newLead/fetchCallDetails',
  async (leadId, { rejectWithValue }) => {
    try {
      return await newLeadService.getCallDetails(leadId);
    } catch (error) {
      return rejectWithValue(error instanceof Error ? error.message : 'Unknown Cause: Failed to fetch call details');
    }
  }
);

export const fetchActivitiesThunk = createAsyncThunk<
  GetActivitiesResponse,
  string
>(
  'newLead/fetchActivities',
  async (leadId, { rejectWithValue }) => {
    try {
      return await newLeadService.getActivities(leadId);
    } catch (error) {
      return rejectWithValue(error instanceof Error ? error.message : 'Unknown Cause: Failed to fetch activities');
    }
  }
);

export const addActivityNoteThunk = createAsyncThunk<
  { response: AddActivityNoteResponse; content: string; officerName: string },
  { leadId: string; content: string }
>(
  'newLead/addActivityNote',
  async (payload, { getState, rejectWithValue }) => {
    try {
      const state = getState() as RootState;
      const userEmail = state.auth?.user?.email;
      const loginEmail =
        userEmail && !userEmail.toLowerCase().endsWith('@id.openagrinet.internal') ? userEmail : null;
      const officerName = loginEmail || state.auth?.user?.name || 'Current User';
      const cleanLeadId = (payload.leadId || '').replace(/^#/, '');

      if (cleanLeadId === 'new') {
        const mockResponse: AddActivityNoteResponse = {
          comment_id: `new-${Date.now()}`
        };
        return { response: mockResponse, content: payload.content, officerName };
      }

      const response = await newLeadService.addActivityNote(payload);
      return { response, content: payload.content, officerName };
    } catch (error) {
      return rejectWithValue(error instanceof Error ? error.message : 'Unknown Cause: Failed to add note');
    }
  }
);

export const fetchLeadProfileThunk = createAsyncThunk<SpecificLeadAPI[], string>(
  'newLead/fetchLeadProfile',
  async (leadId: string, { dispatch, rejectWithValue }) => {
    try {
      const leads = await newLeadService.getLeadProfile(leadId);
      if (leads.length > 0) {
        const lead = leads[0];
        if (lead && lead.assigned_to) {
          dispatch(fetchAssignmentInfoThunk({ id: lead.assigned_to, name: lead.assignee_name }));
        } else if (lead?.assignee_name) {
          dispatch(setHeldAssignment(lead.assignee_name));
        }
      }
      return leads;
    } catch (error) {
      return rejectWithValue(error instanceof Error ? error.message : 'Unknown Cause: Failed to fetch lead profile');
    }
  }
);

export const fetchCreditInfoThunk = createAsyncThunk<
  CreditInfoAPI[],
  string
>(
  'newLead/fetchCreditInfo',
  async (leadId, { rejectWithValue }) => {
    try {
      return await newLeadService.getCreditInfo(leadId);
    } catch (error) {
      return rejectWithValue(error instanceof Error ? error.message : 'Unknown Cause: Failed to fetch credit info');
    }
  }
);

export const addCreditInfoThunk = createAsyncThunk<
  { response: AddCreditInfoResponse; payload: { leadId: string; loan_product?: string; loan_type?: string; loan_amount: number | string; purpose_message?: string } },
  { leadId: string; loan_product?: string; loan_type?: string; loan_amount: number | string; purpose_message?: string }
>(
  'newLead/addCreditInfo',
  async (payload, { rejectWithValue, dispatch }) => {
    try {
      const response = await newLeadService.addCreditInfo({
        lead_id: normalizeLeadId(payload.leadId),
        ...(payload.loan_product !== undefined ? { loan_product: payload.loan_product } : {}),
        ...(payload.loan_type !== undefined ? { loan_type: payload.loan_type } : {}),
        loan_amount: Number(payload.loan_amount),
        ...(payload.purpose_message !== undefined ? { purpose_message: payload.purpose_message } : {})
      });
      // The list and the audit history both changed on the server; reload them
      // rather than guessing the row (the product name only exists there).
      await Promise.all([
        dispatch(fetchCreditInfoThunk(payload.leadId)),
        dispatch(fetchActivitiesThunk(payload.leadId)),
      ]);
      return { response, payload };
    } catch (error) {
      if (error instanceof ApiError) {
        return rejectWithValue(error.responseData);
      }
      return rejectWithValue(error instanceof Error ? error.message : 'Unknown Cause: Failed to add credit info');
    }
  }
);

export const updateCreditInfoThunk = createAsyncThunk<
  AddCreditInfoResponse,
  { leadId: string; creditInfoId: string; loan_product?: string; loan_type?: string; loan_amount?: number | string; purpose_message?: string }
>(
  'newLead/updateCreditInfo',
  async ({ leadId, creditInfoId, ...changes }, { rejectWithValue, dispatch }) => {
    try {
      const response = await newLeadService.updateCreditInfo({
        lead_id: normalizeLeadId(leadId),
        credit_info_id: creditInfoId,
        ...(changes.loan_product !== undefined ? { loan_product: changes.loan_product } : {}),
        ...(changes.loan_type !== undefined ? { loan_type: changes.loan_type } : {}),
        ...(changes.loan_amount !== undefined ? { loan_amount: Number(changes.loan_amount) } : {}),
        ...(changes.purpose_message !== undefined ? { purpose_message: changes.purpose_message } : {}),
      });
      await Promise.all([
        dispatch(fetchCreditInfoThunk(leadId)),
        dispatch(fetchActivitiesThunk(leadId)),
      ]);
      return response;
    } catch (error) {
      if (error instanceof ApiError) {
        return rejectWithValue(error.responseData);
      }
      return rejectWithValue(error instanceof Error ? error.message : 'Unknown Cause: Failed to update credit info');
    }
  }
);

export const submitNewLeadThunk = createAsyncThunk<
  CreateLeadResponse,
  void
>(
  'newLead/submitLead',
  async (_, { getState, rejectWithValue }) => {
    try {
      const { draft } = (getState() as RootState).newLead;
      // CreateLeadForm validates draft.phoneNumber against this same schema
      // before dispatching, so reuse it here rather than re-deriving the
      // sanitization by hand — the validated value and the sent value can't
      // drift apart. LeadLayoutGrid's own submit path does not pre-validate,
      // so fall back to the raw value (as before) rather than throwing when
      // the schema rejects it; the backend remains the final validator for
      // that path.
      // The field itself only ever holds a bare local number (no
      // country-code selector on this form) — the backend stores/matches
      // leads by phone_number in "+251..." E.164 form (api-flow-backend.md),
      // so the dial code is added here, once, at the payload boundary. Only
      // do that when the value actually parsed as a bare local number —
      // the raw fallback (see comment above) could be anything, and
      // prepending +251 to it unconditionally would deform it further
      // rather than passing it through as-is for the backend to validate.
      const parsed = createLeadSchema.safeParse({ phoneNumber: draft.phoneNumber });
      const phoneNumberForBackend = parsed.success
        ? `${LEAD_PHONE_COUNTRY_CODE}${parsed.data.phoneNumber}`
        : draft.phoneNumber;

      const payload = {
        phone_number: phoneNumberForBackend,
        first_name: draft.firstName,
        last_name: draft.lastName,
        email: draft.email,
        lead_source: 'Agent Entry',
        external_id: '',
      };

      return await newLeadService.createLead(payload);
    } catch (error) {
      if (error instanceof ApiError) {
        const details = extractFieldErrors(error);
        if (Object.keys(details).length > 0) return rejectWithValue({ message: error.message, details });
      }
      return rejectWithValue({ message: error instanceof Error ? error.message : 'Unknown Cause: Failed to create lead' });
    }
  }
);

export const updateLeadStatusThunk = createAsyncThunk<
  { response: UpdateLeadStatusResponse; payload: { leadId: string; status: string; reason: string; duplicateOf?: string | undefined } },
  { leadId: string; status: string; reason: string; duplicateOf?: string | undefined }
>(
  'newLead/updateLeadStatus',
  async (payload, { rejectWithValue }) => {
    try {
      const response = await newLeadService.updateLeadStatus({
        lead_id: payload.leadId,
        status: payload.status,
        reason: payload.reason,
        ...(payload.duplicateOf ? { duplicate_of: payload.duplicateOf } : {}),
      });
      return { response, payload };
    } catch (error) {
      return rejectWithValue(error instanceof Error ? error.message : 'Unknown Cause: Failed to update lead status');
    }
  }
);

const newLeadSlice = createSlice({
  name: 'newLead',
  initialState,
  reducers: {
    setLeadSource(state, action: PayloadAction<string>) {
      state.leadSource = action.payload;
    },
    setLeadStatus(state, action: PayloadAction<string>) {
      state.leadStatus = action.payload;
    },
    addCreditInfo(state, action: PayloadAction<Omit<CreditInfo, 'id'>>) {
      const newCreditInfo: CreditInfo = {
        id: `CI-${crypto.randomUUID()}`,
        ...action.payload
      };
      state.creditInfo.push(newCreditInfo);
    },
    updateNewLeadDraft(state, action: PayloadAction<Partial<NewLeadDraft>>) {
      state.draft = { ...state.draft, ...action.payload };
    },
    resetNewLeadDraft(state) {
      state.draft = getInitialDraft();
    },
    setVerificationBlocked(state, action: PayloadAction<boolean>) {
      state.verificationBlocked = action.payload;
    },
    setLeadVerificationOutcome(
      state,
      action: PayloadAction<{ status?: string | undefined; isTerminal?: boolean | undefined; duplicateOf?: string | null | undefined }>
    ) {
      if (action.payload.status) state.leadStatus = action.payload.status;
      if (typeof action.payload.isTerminal === 'boolean') state.isTerminal = action.payload.isTerminal;
      if (action.payload.duplicateOf !== undefined) state.duplicateOf = action.payload.duplicateOf;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(initializeLead, (state, action) => {
        const isSameLead = action.payload.id === state.activeLeadId;
        state.activeLeadId = action.payload.id || null;
        state.leadStatus = action.payload.status || '';
        state.leadSource = action.payload.source || '';

        if (!isSameLead) {
          state.creditInfo = [];
          state.callDetails = [];
          state.activities = [];
          state.loanApplicationAudit = [];
          state.leadPhoneNumber = '';
          state.leadFirstName = '';
          state.leadLastName = '';
          state.verificationBlocked = false;
          state.duplicateOf = null;
          state.isTerminal = null;
        }
        state.isSubmitting = false;
      })
      .addCase(clearForm, () => {
        return getInitialState();
      })
      .addCase(fetchLeadMetadataThunk.fulfilled, (state, action) => {
        if (!action.payload) return;
        const payload = action.payload;
        state.leadSourcesOptions = payload.sources || [];
        state.leadStatusesOptions = payload.statuses || [];
        state.loanTypesOptions = payload.loan_types || [];
      })
      .addCase(fetchCallDetailsThunk.fulfilled, (state, action) => {
        const logsArray = action.payload.call_logs || [];
        state.callDetails = logsArray.map((log, index: number) => ({
          id: log.ref_id ? `${log.ref_id}-${index}` : `call-${index}`,
          status: log.source || 'Unknown',
          timing: formatTiming(log.received || '', ' • ', true),
          receivedAt: log.received || log.timestamp || undefined,
          // The file is private: it plays through the API, not from its stored path.
          voiceNoteUrl: log.voice_note
            ? `/api/proxy/v1/leads/${encodeURIComponent(action.payload.lead_id)}/voice-notes/${encodeURIComponent(log.voice_note.split('/').pop() ?? '')}`
            : undefined
        }));
      })
      .addCase(fetchActivitiesThunk.fulfilled, (state, action) => {
        const timeline = action.payload.timeline || [];
        state.activities = timeline.map((item, index: number) => ({
          id: item.name || `unknown_activity-${index}`,
          author: item.owner || 'unknown',
          type: item.event_type || 'unknown',
          title: item.event_title || 'unknown',
          content: item.event_description || 'unknown',
          timestamp: formatTiming(item.creation || '', ' - ', false)
        }));
        const auditEvents = action.payload.loan_application_audit || [];
        state.loanApplicationAudit = auditEvents.map((item, index: number) => ({
          id: item.name || `loan-audit-${index}`,
          loanDetails: item.loan_details ?? null,
          loanApplication: item.loan_application || '',
          externalId: item.external_id ?? null,
          applicationIdMismatch: Boolean(item.application_id_mismatch),
          leadApplicationIds: Array.isArray(item.lead_application_ids) ? item.lead_application_ids : [],
          leadExternalIds: Array.isArray(item.lead_external_ids) ? item.lead_external_ids : [],
          bankCode: item.bank_code || item.bank || '—',
          bankName: item.bank_name || item.bank_code || item.bank || '—',
          statusLabel: item.status_label || item.event_title || item.event_type || '—',
          eventType: item.event_type || '',
          eventTitle: item.event_title || '',
          description: item.event_description || '',
          creation: item.creation || '',
          owner: item.owner ?? null,
        }));
      })
      .addCase(fetchCreditInfoThunk.fulfilled, (state, action) => {
        const info = action.payload || [];
        state.creditInfo = info.map((item, index: number) => ({
          id: item.name || `cr-${index}`,
          ...(item.loan_product ? { productId: item.loan_product } : {}),
          type: item.loan_type || 'Unknown',
          amount: String(item.loan_amount || '0'),
          purpose: item.purpose_message || ''
        }));
      })
      .addCase(fetchLeadProfileThunk.fulfilled, (state, action) => {
        const leads = action.payload;
        if (leads.length > 0) {
          const lead = leads[0];
          if (lead) {
            if (lead.status) state.leadStatus = lead.status;
            if (lead.lead_source) state.leadSource = lead.lead_source;
            if (lead.phone_number) state.leadPhoneNumber = lead.phone_number;
            if (lead.first_name) state.leadFirstName = lead.first_name;
            if (lead.last_name) state.leadLastName = lead.last_name;
            if (lead.duplicate_of !== undefined) state.duplicateOf = lead.duplicate_of ?? null;
            if (typeof lead.is_terminal === 'boolean') state.isTerminal = lead.is_terminal;
          }
        }
      })
      .addCase(fetchLeadDetailsThunk.fulfilled, (state, action) => {
        const payload = action.payload;
        if (payload) {
          if (payload.firstName) state.leadFirstName = payload.firstName;
          if (payload.lastName) state.leadLastName = payload.lastName;
          if (payload.phoneNumber && !state.leadPhoneNumber) state.leadPhoneNumber = payload.phoneNumber;
          if (payload.duplicateOf) state.duplicateOf = payload.duplicateOf;
          if (typeof payload.isTerminal === 'boolean') state.isTerminal = payload.isTerminal;
        }
      })
      .addCase(addActivityNoteThunk.fulfilled, (state, action) => {
        const { response, content, officerName } = action.payload;
        state.activities.unshift({
          id: response.comment_id || `new-${Date.now()}`,
          author: response.owner || officerName || 'Current User',
          type: 'Commented',
          title: 'Agent Note',
          content: content || '',
          timestamp: formatTiming(new Date().toISOString(), ' - ', false)
        });
      })
      .addCase(submitNewLeadThunk.pending, (state) => {
        state.isSubmitting = true;
      })
      .addCase(submitNewLeadThunk.fulfilled, (state) => {
        state.isSubmitting = false;
        state.draft = getInitialDraft();
      })
      .addCase(submitNewLeadThunk.rejected, (state) => {
        state.isSubmitting = false;
      })
      .addCase(updateLeadStatusThunk.fulfilled, (state, action) => {
        state.leadStatus = action.payload.payload.status;
        state.verificationBlocked = false;
      })
      .addCase(scheduleVisitThunk.fulfilled, (state) => {
        state.verificationBlocked = false;
      });
  }
});

export const {
  setLeadSource,
  setLeadStatus,
  addCreditInfo,
  updateNewLeadDraft,
  resetNewLeadDraft,
  setVerificationBlocked,
  setLeadVerificationOutcome
} = newLeadSlice.actions;

export { initializeLead, clearForm };

export const selectNewLeadState = (state: RootState) => state.newLead;

export const selectActiveLeadId = (state: RootState) => state.newLead.activeLeadId;
export const selectLeadSource = (state: RootState) => state.newLead.leadSource;
export const selectLeadStatus = (state: RootState) => state.newLead.leadStatus;
export const selectLeadSourcesOptions = (state: RootState) => state.newLead.leadSourcesOptions;
export const selectLeadStatusesOptions = (state: RootState) => state.newLead.leadStatusesOptions;
export const selectLoanTypesOptions = (state: RootState) => state.newLead.loanTypesOptions;
export const selectCreditInfo = (state: RootState) => state.newLead.creditInfo;
export const selectVerificationBlocked = (state: RootState) => state.newLead.verificationBlocked;
export const selectCallDetails = (state: RootState) => state.newLead.callDetails;
export const selectActivities = (state: RootState) => state.newLead.activities;
export const selectLoanApplicationAudit = (state: RootState) => state.newLead.loanApplicationAudit;
export const selectIsSubmitting = (state: RootState) => state.newLead.isSubmitting;
export const selectNewLeadDraft = (state: RootState) => state.newLead.draft;
export const selectLeadPhoneNumber = (state: RootState) => state.newLead.leadPhoneNumber;
export const selectLeadFirstName = (state: RootState) => state.newLead.leadFirstName;
export const selectLeadLastName = (state: RootState) => state.newLead.leadLastName;
export const selectLeadDuplicateOf = (state: RootState) => state.newLead.duplicateOf;
export const selectIsLeadTerminal = (state: RootState) => state.newLead.isTerminal;

// Lead is frozen when the backend marks it terminal (`is_terminal`, derived from
// `terminal_lead_statuses()`). Treat as not finalized until `is_terminal` is known true
// so a loading or failed details request does not silently freeze the lead.
export const selectIsLeadFinalized = (state: RootState) => {
  return state.newLead.isTerminal === true;
};

// From Verified onward (or any terminal status reported by the backend) no new credit entry is allowed (A2C-561).
export const selectIsLeadVerifiedOrLater = (state: RootState) => {
  if (state.newLead.isTerminal === true) return true;
  const status = state.newLead.leadStatus?.toLowerCase() || '';
  return (
    status === 'verified' || status === 'rejected' || status.startsWith('assigned to ') || status.startsWith('loan ')
  );
};

export const newLeadReducer =newLeadSlice.reducer;
