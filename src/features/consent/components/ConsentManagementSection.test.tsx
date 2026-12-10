import { authReducer } from '@/features/auth/store/authSlice';
import type { User } from '@/features/auth/types/auth.types';
import { farmerReducer } from '@/features/new-lead/store/farmerSlice';
import { newLeadReducer } from '@/features/new-lead/store/newLeadSlice';
import { configureStore } from '@reduxjs/toolkit';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { consentService } from '../api/consent.service';
import { consentReducer } from '../store/consentSlice';
import { ConsentManagementSection } from './ConsentManagementSection';

vi.mock('next/navigation', () => ({ useParams: () => ({}) }));

afterEach(cleanup);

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

const FARMER = { kind: 'farmer', email: 'a@oan.test', name: 'Abebe' } as const;

describe("ConsentManagementSection — a farmer acts only for themselves (A2C-563)", () => {
  it('pre-fills the farmer\'s own Fayda ID and makes it read-only', () => {
    renderSection({ ...FARMER, faydaId: '1234567890' });

    const field = screen.getByLabelText(/your fayda id/i);
    expect(field).toHaveValue('1234567890');
    expect(field).toHaveAttribute('readonly');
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

    expect(await screen.findByText('Consent Selection')).toBeInTheDocument();
    expect(screen.getByText('Signed Consent Form PDF')).toBeInTheDocument();
    expect(screen.getByText('First Name')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /submit & request otp/i }));

    await waitFor(() => {
      expect(screen.getByText('Enter Verification Code')).toBeInTheDocument();
    });
    expect(consentService.createConsentRequest).toHaveBeenCalledWith({
      farmerId: '1234567890',
      leadId: 'LEAD-1',
    });
  });
});
