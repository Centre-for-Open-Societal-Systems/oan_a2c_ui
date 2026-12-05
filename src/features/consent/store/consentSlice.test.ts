import { configureStore, ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RootState } from '@/store';
import { consentService } from '../api/consent.service';
import { newLeadService } from '@/features/new-lead/api/newLead.service';
import { initializeLead } from '@/features/new-lead/store/actions';
import { farmerReducer } from '@/features/new-lead/store/farmerSlice';
import { fetchFarmerDataThunk, consentReducer } from './consentSlice';

vi.mock('../api/consent.service', () => ({
  consentService: {
    fetchFarmerData: vi.fn(),
  },
}));

vi.mock('@/features/new-lead/api/newLead.service', () => ({
  newLeadService: {
    getLeadDetails: vi.fn(),
  },
}));

vi.mock('@/lib/logger', () => ({
  logger: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const baseDetails = {
  firstName: '',
  lastName: '',
  location: '',
  phoneNumber: '',
  email: '',
  gender: '',
};

const fetchPayload = {
  leadId: 'LEAD-1',
  consentFormFilename: 'consent.pdf',
  consentFormBase64: 'base64==',
};

function createTestStore() {
  const store = configureStore({
    reducer: { consent: consentReducer, farmer: farmerReducer },
  });
  store.dispatch(initializeLead({ consentRequestId: 'CR-123' }));
  const dispatch = store.dispatch as unknown as ThunkDispatch<RootState, unknown, UnknownAction>;
  return { ...store, dispatch };
}

const getLeadDetailsMock = vi.mocked(newLeadService.getLeadDetails);
const fetchFarmerDataMock = vi.mocked(consentService.fetchFarmerData);

describe('fetchFarmerDataThunk', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('resolves when demographic sync reports the profile is created', async () => {
    fetchFarmerDataMock.mockResolvedValue({ status: 'Data fetched' });
    getLeadDetailsMock.mockResolvedValue({ ...baseDetails, farmer_profile_created: true });
    const store = createTestStore();

    const result = await store.dispatch(fetchFarmerDataThunk(fetchPayload));

    expect(result.type).toBe('consent/fetchFarmerData/fulfilled');
    expect(fetchFarmerDataMock).toHaveBeenCalledWith({
      lead_id: 'LEAD-1',
      consent_request: 'CR-123',
      consent_form_filename: 'consent.pdf',
      consent_form_base64: 'base64==',
    });
    expect(store.getState().consent.consentError).toBeNull();
  });

  it('propagates demographic-sync failure instead of silently succeeding', async () => {
    fetchFarmerDataMock.mockResolvedValue({ status: 'Data fetched' });
    getLeadDetailsMock.mockResolvedValue({
      ...baseDetails,
      farmer_profile_created: false,
      consent_request_status: 'Failed',
    });
    const store = createTestStore();

    const result = await store.dispatch(fetchFarmerDataThunk(fetchPayload));

    expect(result.type).toBe('consent/fetchFarmerData/rejected');
    expect(result.payload).toBe('Demographic sync failed. Please request a new OTP and re-submit the consent.');
    expect(store.getState().consent.consentError).toBe(
      'Demographic sync failed. Please request a new OTP and re-submit the consent.'
    );
  });

  it('aborts demographic polling when the outer fetch is aborted', async () => {
    fetchFarmerDataMock.mockResolvedValue({ status: 'Data fetched' });
    getLeadDetailsMock.mockResolvedValue({ ...baseDetails, farmer_profile_created: false });
    const store = createTestStore();

    const request = store.dispatch(fetchFarmerDataThunk(fetchPayload));
    await vi.advanceTimersByTimeAsync(0);
    request.abort();

    const result = await request;
    expect(result.type).toBe('consent/fetchFarmerData/rejected');

    const callsRightAfterAbort = getLeadDetailsMock.mock.calls.length;
    await vi.advanceTimersByTimeAsync(30000);
    expect(getLeadDetailsMock.mock.calls.length).toBe(callsRightAfterAbort);
  });
});
