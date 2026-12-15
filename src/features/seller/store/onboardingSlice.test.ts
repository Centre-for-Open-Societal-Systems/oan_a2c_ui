import type { AppDispatch, RootState } from '@/store';
import { configureStore } from '@reduxjs/toolkit';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BankProfile } from '../api/onboarding.service';

const mockProfile: BankProfile = {
  bank_id: 'A2C-BANK-0001',
  bank_code: 'BNK001',
  bank_name: 'Test Bank',
  brand_name: 'Test Brand',
  entity_type: 'Bank',
  registered_street: 'Main St',
  registered_zone: 'Zone 1',
  registered_region: 'Region 1',
  registered_postal_code: '1000',
  registered_email: 'test@bank.com',
  registered_phone: '+251911000000',
  status: 'In Review',
  gro_name: 'GRO Person',
  gro_mobile: '+251911111111',
  ops_name: 'OPS Person',
  ops_mobile: '+251922222222',
  kyc_document: '/api/proxy/v1/banks/me/kyc-documents',
  kyc_document_uploaded: true,
  org_grievance_updated: true,
};

const serviceMock = {
  registerSeller: vi.fn(),
  registerBank: vi.fn(),
  saveOrgContacts: vi.fn(async () => ({ data: { message: 'Success' } })),
  uploadKycDocument: vi.fn(async () => ({ data: { message: 'Success', file_url: '/api/proxy/v1/banks/me/kyc-documents' } })),
  getBankProfile: vi.fn(async () => ({ data: mockProfile })),
  updateBankProfile: vi.fn(),
  uploadImage: vi.fn(),
};

const getUserProfile = vi.hoisted(() => vi.fn());
vi.mock('@/features/auth/api/authApi', () => ({ getUserProfile }));

vi.mock('../api/onboarding.service', () => ({
  onboardingService: serviceMock,
}));

const {
  fetchAccountContact,
  selectAccountContact,
  selectAccountContactStatus,
  registerBank,
  selectOnboardingRegistrationFieldErrors,
  selectOnboardingRegistrationError,
  fetchBankProfile,
  saveOrgContacts,
  uploadKycDocument,
  selectBankProfile,
  selectBankProfileStatus,
  selectBankProfileError,
  sellerOnboardingReducer,
} = await import('./onboardingSlice');

function createTestStore() {
  return configureStore({
    reducer: {
      sellerOnboarding: sellerOnboardingReducer,
    },
  });
}

describe('onboardingSlice — bankProfile and KYC flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches and populates bank profile and KYC document URL', async () => {
    const store = createTestStore();
    expect(selectBankProfileStatus(store.getState() as unknown as RootState)).toBe('idle');
    expect(selectBankProfile(store.getState() as unknown as RootState)).toBeNull();

    await (store.dispatch as AppDispatch)(fetchBankProfile());

    const state = store.getState() as unknown as RootState;
    expect(selectBankProfileStatus(state)).toBe('succeeded');
    expect(selectBankProfile(state)).toEqual(mockProfile);
    expect(selectBankProfile(state)?.kyc_document).toBe('/api/proxy/v1/banks/me/kyc-documents');
  });

  it('handles fetchBankProfile rejection', async () => {
    serviceMock.getBankProfile.mockRejectedValueOnce(new Error('Network error'));
    const store = createTestStore();

    await (store.dispatch as AppDispatch)(fetchBankProfile());

    const state = store.getState() as unknown as RootState;
    expect(selectBankProfileStatus(state)).toBe('failed');
    expect(selectBankProfileError(state)).toBe('Network error');
  });

  it('updates bankProfile when uploadKycDocument succeeds', async () => {
    const store = createTestStore();
    await (store.dispatch as AppDispatch)(fetchBankProfile());

    await (store.dispatch as AppDispatch)(
      uploadKycDocument({ filename: 'replacement.pdf', filedata: 'base64pdf' })
    );

    const state = store.getState() as unknown as RootState;
    expect(selectBankProfile(state)?.kyc_document).toBe('/api/proxy/v1/banks/me/kyc-documents');
    expect(selectBankProfile(state)?.kyc_document_uploaded).toBe(true);
  });

  it('updates bankProfile when saveOrgContacts succeeds', async () => {
    const store = createTestStore();
    await (store.dispatch as AppDispatch)(fetchBankProfile());

    await (store.dispatch as AppDispatch)(
      saveOrgContacts({
        gro_name: 'New GRO',
        gro_mobile: '+251999999999',
        ops_name: 'New OPS',
        ops_mobile: '+251988888888',
      })
    );

    const profile = selectBankProfile(store.getState() as unknown as RootState);
    expect(profile?.org_grievance_updated).toBe(true);
    expect(profile?.gro_name).toBe('New GRO');
    expect(profile?.gro_mobile).toBe('+251999999999');
    expect(profile?.ops_name).toBe('New OPS');
    expect(profile?.ops_mobile).toBe('+251988888888');
  });
});

describe('onboardingSlice — registerBank field errors (A2C-596)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const payload = {
    bank_name: 'Demo Bank',
    brand_name: '',
    entity_type: 'Bank',
    bank_code: '0012345678',
    registered_street: 'Bole Road',
    registered_zone: 'Zone 1',
    registered_region: 'Addis Ababa',
    registered_country: 'Ethiopia',
    registered_postal_code: '12AB',
    registered_email: 'admin@bank.com',
    registered_phone: '+251911223344',
    website: null,
  };

  it('keeps the message the API sent for each refused field', async () => {
    serviceMock.registerBank.mockRejectedValueOnce(
      Object.assign(new Error('Validation failed'), {
        responseData: { details: { registered_postal_code: 'Postal code must be 4–6 digits.' } },
      }),
    );
    const store = createTestStore();

    await (store.dispatch as AppDispatch)(registerBank(payload));

    const state = store.getState() as unknown as RootState;
    expect(selectOnboardingRegistrationFieldErrors(state)).toEqual({ registered_postal_code: 'Postal code must be 4–6 digits.' });
    expect(selectOnboardingRegistrationError(state)).toBe('Validation failed');
  });

  it('has no field errors when the failure belongs to no field', async () => {
    serviceMock.registerBank.mockRejectedValueOnce(new Error('This registration number is already in use.'));
    const store = createTestStore();

    await (store.dispatch as AppDispatch)(registerBank(payload));

    const state = store.getState() as unknown as RootState;
    expect(selectOnboardingRegistrationFieldErrors(state)).toEqual({});
    expect(selectOnboardingRegistrationError(state)).toBe('This registration number is already in use.');
  });
});

describe('onboardingSlice — account contact details (A2C-596)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('keeps the email and phone exactly as the account holds them', async () => {
    getUserProfile.mockResolvedValueOnce({
      personal_information: { email_address: ' admin@bank.com ', phone_number: '+44 7911 123456' },
    });
    const store = createTestStore();

    await (store.dispatch as AppDispatch)(fetchAccountContact());

    const state = store.getState() as unknown as RootState;
    expect(selectAccountContactStatus(state)).toBe('succeeded');
    expect(selectAccountContact(state)).toEqual({ email: 'admin@bank.com', phone: '+44 7911 123456' });
  });

  it('uses empty values for what the account does not have', async () => {
    getUserProfile.mockResolvedValueOnce({ personal_information: { email_address: null, phone_number: null } });
    const store = createTestStore();

    await (store.dispatch as AppDispatch)(fetchAccountContact());

    expect(selectAccountContact(store.getState() as unknown as RootState)).toEqual({ email: '', phone: '' });
  });

  it('leaves no contact details when the account cannot be read', async () => {
    getUserProfile.mockRejectedValueOnce(new Error('offline'));
    const store = createTestStore();

    await (store.dispatch as AppDispatch)(fetchAccountContact());

    const state = store.getState() as unknown as RootState;
    expect(selectAccountContactStatus(state)).toBe('failed');
    expect(selectAccountContact(state)).toBeNull();
  });
});
