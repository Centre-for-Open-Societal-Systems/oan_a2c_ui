import { authReducer } from '@/features/auth/store/authSlice';
import type { User } from '@/features/auth/types/auth.types';
import { farmerReducer } from '@/features/new-lead/store/farmerSlice';
import { newLeadReducer } from '@/features/new-lead/store/newLeadSlice';
import { configureStore } from '@reduxjs/toolkit';
import { cleanup, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

const FARMER = { kind: 'farmer', email: 'a@oan.test', name: 'Abebe', permissions: [] as string[] } as const;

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
});
