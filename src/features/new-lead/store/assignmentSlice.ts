import type { RootState } from '@/store';
import { ApiErrorCode } from '@/lib/api/apiErrors';
import { extractErrorMessage } from '@/lib/api/authEnvelope';
import { ApiError } from '@/lib/api/fetchApi';
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { AgentSource, AssignableUserAPI, AssignLeadResponse, newLeadService } from '../api/newLead.service';
import { clearForm, initializeLead } from './actions';

interface Assignment {
  agentId: string;
  assigneeName: string;
  region: string;
}

interface AssignmentState {
  assignment: Assignment | null;
}

const initialState: AssignmentState = {
  assignment: null,
};

export const fetchAssignmentInfoThunk = createAsyncThunk<AssignableUserAPI[], { id: string; name?: string | undefined }>(
  'assignment/fetchAssignmentInfo',
  async ({ id }, { rejectWithValue }) => {
    try {
      const response = await newLeadService.getAssignableUsers(id);
      return response;
    } catch (error) {
      return rejectWithValue(error instanceof Error ? error.message : 'Unknown Cause: Failed to fetch assignment info');
    }
  }
);

export const assignLeadThunk = createAsyncThunk<
  AssignLeadResponse,
  { leadId: string; assigneeName: string; assigneeId?: string; gender?: string; region?: string; date?: string; email?: string; agentKind?: AgentSource }
>(
  'assignment/assignLead',
  async (payload, { rejectWithValue }) => {
    try {
      const response = await newLeadService.assignLead(payload);
      return response;
    } catch (error) {
      if (error instanceof ApiError && error.status === 403) {
        return rejectWithValue(extractErrorMessage(error.responseData) || ApiErrorCode.Forbidden);
      }
      return rejectWithValue(error instanceof Error ? error.message : 'Unknown Cause: Failed to assign lead');
    }
  }
);

const assignmentSlice = createSlice({
  name: 'assignment',
  initialState,
  reducers: {
    clearAssignmentState() {
      return initialState;
    },
    // A lead held for an agent who has not signed in yet carries only their name.
    setHeldAssignment(state, action: { payload: string }) {
      state.assignment = { agentId: '', assigneeName: action.payload, region: '' };
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(assignLeadThunk.fulfilled, (state, action) => {
        const p = action.payload.payload;
        state.assignment = {
          agentId: p.assigneeId || '',
          assigneeName: p.assigneeName,
          region: p.region || ''
        };
      })
      .addCase(fetchAssignmentInfoThunk.fulfilled, (state, action) => {
        const results = action.payload;
        if (results && results.length > 0) {
          const user = results[0];
          if (user) {
            state.assignment = {
              agentId: user.agent_id || '',
              assigneeName: user.full_name || action.meta.arg.name || action.meta.arg.id,
              region: user.region || ''
            };
          }
        } else {
          state.assignment = {
            agentId: '',
            assigneeName: action.meta.arg.name || action.meta.arg.id,
            region: ''
          };
        }
      })
      .addCase(initializeLead, (state) => {
        state.assignment = null;
      })
      .addCase(clearForm, () => {
        return initialState;
      });
  }
});

export const { clearAssignmentState, setHeldAssignment } = assignmentSlice.actions;
export const assignmentReducer = assignmentSlice.reducer;

export const selectAssignmentState = (state: RootState) => state.assignment;

