import { authReducer } from '@/features/auth/store/authSlice';
import type { User } from '@/features/auth/types/auth.types';
import { farmerReducer, searchFarmerThunk, setFarmerId } from '@/features/new-lead/store/farmerSlice';
import { newLeadReducer } from '@/features/new-lead/store/newLeadSlice';
import { configureStore } from '@reduxjs/toolkit';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { consentService } from '../api/consent.service';
import { consentReducer } from '../store/consentSlice';
import { ConsentManagementSection } from './ConsentManagementSection';

vi.mock('next/navigation', () => ({ useParams: () => ({}) }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderSection(user: User) {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      consent: consentReducer,
      farmer: farmerReducer,
      newLead: newLeadReducer,
    },
    preloadedState: { auth: { user, status: 'succeeded' as const, error: null } },
  });
  render(
    <Provider store={store}>
      <ConsentManagementSection audience="farmer" leadId="LEAD-1" />
    </Provider>
  );
}

const FARMER = { kind: 'farmer', email: 'a@oan.test', name: 'Abebe', permissions: [] as string[] } as const;

describe("ConsentManagementSection — a farmer acts only for themselves (A2C-563)", () => {
  it('pre-fills the farmer\'s own Fayda ID and makes it read-only', () => {
    renderSection({ ...FARMER, faydaId: '1234567890' });

    const field = screen.getByLabelText(/your fayda id/i);
    expect(field).toHaveValue('1234567890');
    expect(field).toHaveAttribute('readonly');
  });

  it('still offers the OTP request when the apply page clears the farmer slice after mount', async () => {
    vi.spyOn(consentService, 'get_consent_reasons').mockResolvedValue([]);
    vi.spyOn(consentService, 'get_consent_allowed_fields').mockResolvedValue([]);
    const store = configureStore({
      reducer: { auth: authReducer, consent: consentReducer, farmer: farmerReducer, newLead: newLeadReducer },
      preloadedState: { auth: { user: { ...FARMER, faydaId: '1234567890' } as User, status: 'succeeded' as const, error: null } },
    });
    render(
      <Provider store={store}>
        <ConsentManagementSection audience="farmer" leadId="LEAD-1" />
      </Provider>
    );
    // ConsentManagement's parent effect runs after this component's and wipes the slice.
    act(() => {
      store.dispatch(setFarmerId(''));
    });

    expect(screen.getByLabelText(/your fayda id/i)).toHaveValue('1234567890');
    expect(await screen.findByRole('button', { name: /request otp/i })).toBeInTheDocument();
  });

  it('leaves the field editable before the first lookup has recorded an ID', () => {
    renderSection({ ...FARMER, faydaId: null });

    const field = screen.getByLabelText(/your fayda id/i);
    expect(field).toHaveValue('');
    expect(field).not.toHaveAttribute('readonly');
  });

  it('shows consent selection & PDF upload in Step 1 and opens the OTP modal on submit', async () => {
    vi.spyOn(consentService, 'get_consent_reasons').mockResolvedValue([
      { id: 1, name: 'LOAN_ASSESSMENT', description: 'Loan assessment' },
    ]);
    vi.spyOn(consentService, 'get_consent_allowed_fields').mockResolvedValue([
      { id: 1, name: 'First Name', code: 'first_name' },
    ]);
    vi.spyOn(consentService, 'createConsentRequest').mockResolvedValue({
      consent_request: 'REQ-100',
      transaction_id: 'TXN-100',
      masked_phone: 'XXXX1234',
    });

    renderSection({ ...FARMER, faydaId: '1234567890' });

    expect(await screen.findByText('First Name')).toBeInTheDocument();
    expect(screen.getByText('Consent Selection')).toBeInTheDocument();
    expect(screen.getByText('Signed Consent Form PDF')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox', { name: /first name/i }));
    fireEvent.click(screen.getByRole('button', { name: /submit & request otp/i }));

    await waitFor(() => {
      expect(screen.getByText('Enter Verification Code')).toBeInTheDocument();
    });
    expect(consentService.createConsentRequest).toHaveBeenCalledWith({
      farmerId: '1234567890',
      leadId: 'LEAD-1',
      consent_type: 'specific',
      consent_reason_id: 1,
      validity_months: 12,
      allowed_data_field_ids: [1],
    });
  });

  it('keeps the PDF upload visible, disables submit, and retries when consent metadata fails to load', async () => {
    const reasonsSpy = vi
      .spyOn(consentService, 'get_consent_reasons')
      .mockRejectedValueOnce(new Error('network error'))
      .mockResolvedValueOnce([{ id: 1, name: 'LOAN_ASSESSMENT', description: 'Loan assessment' }]);
    const fieldsSpy = vi
      .spyOn(consentService, 'get_consent_allowed_fields')
      .mockRejectedValueOnce(new Error('network error'))
      .mockResolvedValueOnce([{ id: 1, name: 'First Name', code: 'first_name' }]);

    renderSection({ ...FARMER, faydaId: '1234567890' });

    expect(await screen.findByText(/could not load consent options/i)).toBeInTheDocument();
    expect(screen.getByText('Signed Consent Form PDF')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /submit & request otp/i })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));

    expect(await screen.findByText('First Name')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /submit & request otp/i })).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: /first name/i }));
    expect(screen.getByRole('button', { name: /submit & request otp/i })).toBeEnabled();
    expect(reasonsSpy).toHaveBeenCalledTimes(2);
    expect(fieldsSpy).toHaveBeenCalledTimes(2);
  });

  it('locks required identity fields so they cannot be unchecked', async () => {
    vi.spyOn(consentService, 'get_consent_reasons').mockResolvedValue([
      { id: 1, name: 'loan_origination', description: 'Loan origination' },
    ]);
    vi.spyOn(consentService, 'get_consent_allowed_fields').mockResolvedValue([
      { id: 1, name: 'FARMER_REGISTRY.farmer_personal_details', data_controller: 'farmer-reg' },
      { id: 2, name: 'CROPSOWN_REGISTRY.crop_sown_details', data_controller: 'crop-reg' },
    ]);

    renderSection({ ...FARMER, faydaId: '1234567890' });

    const personalCheckbox = (await screen.findByRole('checkbox', {
      name: /farmer personal details/i,
    })) as HTMLInputElement;
    const cropCheckbox = screen.getByRole('checkbox', {
      name: /crop sown details/i,
    }) as HTMLInputElement;

    expect(personalCheckbox).toBeDisabled();
    expect(personalCheckbox).toBeChecked();
    expect(cropCheckbox).toBeEnabled();
    expect(cropCheckbox).not.toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: /select all/i }));
    expect(personalCheckbox).toBeChecked();
    expect(cropCheckbox).toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: /deselect all/i }));
    expect(personalCheckbox).toBeChecked();
    expect(cropCheckbox).not.toBeChecked();
  });

  it('clears attached PDF evidence when farmerId changes', async () => {
    vi.spyOn(consentService, 'get_consent_reasons').mockResolvedValue([
      { id: 1, name: 'LOAN_ASSESSMENT', description: 'Loan assessment' },
    ]);
    vi.spyOn(consentService, 'get_consent_allowed_fields').mockResolvedValue([
      { id: 1, name: 'First Name', code: 'first_name' },
    ]);

    const store = configureStore({
      reducer: {
        auth: authReducer,
        consent: consentReducer,
        farmer: farmerReducer,
        newLead: newLeadReducer,
      },
    });
    store.dispatch(setFarmerId('1111111111'));
    store.dispatch(
      searchFarmerThunk.fulfilled(
        { firstName: 'Farmer', lastName: 'One', phoneNumber: '+251900000001', location: '', email: '', gender: '' },
        'req-1',
        '1111111111'
      )
    );

    render(
      <Provider store={store}>
        <ConsentManagementSection audience="agent" leadId="LEAD-1" />
      </Provider>
    );

    const fileInput = (await screen.findByLabelText(/signed consent form pdf/i)) as HTMLInputElement;
    const pdfBytes = new TextEncoder().encode('%PDF-1.4 test');
    const pdfFile = new File([pdfBytes], 'farmer-a.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [pdfFile] } });

    expect(await screen.findByText('farmer-a.pdf')).toBeInTheDocument();

    const farmerInput = screen.getByLabelText(/farmer id \/ fayda id/i);
    fireEvent.change(farmerInput, { target: { value: '2222222222' } });

    await waitFor(() => {
      expect(screen.queryByText('farmer-a.pdf')).not.toBeInTheDocument();
    });
  });

  it('filters registry fields by allowed_purposes and clamps validity by max_validity_duration', async () => {
    vi.spyOn(consentService, 'get_consent_reasons').mockResolvedValue([
      { id: 1, name: 'loan_origination', description: 'Loan origination' },
      { id: 2, name: 'subsidy', description: 'Subsidy' },
    ]);
    vi.spyOn(consentService, 'get_consent_allowed_fields').mockResolvedValue([
      {
        id: 1,
        name: 'First Name',
        data_controller: 'farmer-reg',
        allowed_purposes: ['loan_origination'],
        max_validity_duration: 'P180D',
      },
      {
        id: 2,
        name: 'Parcel ID',
        data_controller: 'land-reg',
        allowed_purposes: ['subsidy'],
        max_validity_duration: 'P365D',
      },
    ]);
    const createSpy = vi.spyOn(consentService, 'createConsentRequest').mockResolvedValue({
      consent_request: 'REQ-200',
      transaction_id: 'TXN-200',
      masked_phone: 'XXXX1234',
    });

    renderSection({ ...FARMER, faydaId: '1234567890' });

    expect(await screen.findByText('First Name')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /submit & request otp/i })).toBeDisabled();

    fireEvent.click(screen.getByRole('combobox'));
    fireEvent.mouseDown(screen.getByRole('option', { name: /loan_origination/i }));

    expect(screen.queryByText('Parcel ID')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '1 Year' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '6 Months' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox', { name: /first name/i }));
    fireEvent.click(screen.getByRole('button', { name: /submit & request otp/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({
        farmerId: '1234567890',
        leadId: 'LEAD-1',
        consent_type: 'specific',
        consent_reason_id: 1,
        validity_months: 6,
        allowed_data_field_ids: [1],
      });
    });
  });

  it('falls back to searchedFarmer phoneNumber when masked_phone is a channel name like PHONE', async () => {
    vi.spyOn(consentService, 'get_consent_reasons').mockResolvedValue([
      { id: 1, name: 'LOAN_ASSESSMENT', description: 'Loan assessment' },
    ]);
    vi.spyOn(consentService, 'get_consent_allowed_fields').mockResolvedValue([
      { id: 1, name: 'First Name', code: 'first_name' },
    ]);
    vi.spyOn(consentService, 'createConsentRequest').mockResolvedValue({
      consent_request: 'REQ-300',
      transaction_id: 'TXN-300',
      masked_phone: 'PHONE',
    });

    const store = configureStore({
      reducer: {
        auth: authReducer,
        consent: consentReducer,
        farmer: farmerReducer,
        newLead: newLeadReducer,
      },
    });
    store.dispatch(setFarmerId('1234567890'));
    store.dispatch(
      searchFarmerThunk.fulfilled(
        { firstName: 'Farmer', lastName: 'One', phoneNumber: '+251******123', location: '', email: '', gender: '' },
        'req-1',
        '1234567890'
      )
    );

    render(
      <Provider store={store}>
        <ConsentManagementSection audience="agent" leadId="LEAD-1" />
      </Provider>
    );

    expect(await screen.findByText('First Name')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: /first name/i }));
    fireEvent.click(screen.getByRole('button', { name: /submit & request otp/i }));

    await waitFor(() => {
      expect(screen.getByText(/A 6-digit code has been sent to the farmer's registered phone \+251\*\*\*\*\*\*123\./)).toBeInTheDocument();
    });
  });
});

describe('ConsentManagementSection — out-of-area warning on the farmer search', () => {
  function renderAgentWithSearch(locationWarning?: { message: string; farmerArea: string; agentArea: string }) {
    const store = configureStore({
      reducer: { auth: authReducer, consent: consentReducer, farmer: farmerReducer, newLead: newLeadReducer },
    });
    store.dispatch(setFarmerId('1234567890'));
    store.dispatch(
      searchFarmerThunk.fulfilled(
        {
          firstName: 'Farmer',
          lastName: 'One',
          phoneNumber: '+251******123',
          location: 'Banja, Barie',
          email: '',
          gender: '',
          locationWarning,
        },
        'req-1',
        '1234567890'
      )
    );
    render(
      <Provider store={store}>
        <ConsentManagementSection audience="agent" leadId="LEAD-1" />
      </Provider>
    );
  }

  it('shows both areas, as a notice that does not disable the search', () => {
    renderAgentWithSearch({ message: 'Different area.', farmerArea: 'Banja, Barie', agentArea: 'Banja, Adi' });

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Different area.');
    expect(alert).toHaveTextContent('Farmer: Banja, Barie');
    expect(alert).toHaveTextContent('Your area: Banja, Adi');
    expect(screen.getByRole('button', { name: /search/i })).toBeEnabled();
  });

  it('shows nothing when there is no warning', () => {
    renderAgentWithSearch(undefined);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
