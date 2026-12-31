import { authReducer } from '@/features/auth/store/authSlice';
import type { User } from '@/features/auth/types/auth.types';
import { consentReducer } from '@/features/consent/store/consentSlice';
import { farmerReducer } from '@/features/new-lead/store/farmerSlice';
import { newLeadReducer } from '@/features/new-lead/store/newLeadSlice';
import { configureStore } from '@reduxjs/toolkit';
import { cleanup, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ConsentManagement from './ConsentManagement';

vi.mock('next/navigation', () => ({ useParams: () => ({}) }));
vi.mock('@/features/consent/api/consent.service', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/features/consent/api/consent.service')>();
  return {
    ...mod,
    consentService: {
      ...mod.consentService,
      get_consent_reasons: vi.fn().mockResolvedValue([]),
      get_consent_allowed_fields: vi.fn().mockResolvedValue([]),
    },
  };
});

afterEach(cleanup);

describe('ConsentManagement — farmer slice (A2C-563)', () => {
  it("keeps the farmer's own Fayda ID in the farmer slice after clearing the previous visit", async () => {
    const user = { kind: 'farmer', email: 'a@oan.test', name: 'Abebe', permissions: [], faydaId: '1234567890' } as User;
    const store = configureStore({
      reducer: { auth: authReducer, consent: consentReducer, farmer: farmerReducer, newLead: newLeadReducer },
      preloadedState: { auth: { user, status: 'succeeded' as const, error: null } },
    });
    render(
      <Provider store={store}>
        <ConsentManagement />
      </Provider>
    );

    expect(store.getState().farmer.farmerId).toBe('1234567890');
    expect(await screen.findByRole('button', { name: /request otp/i })).toBeInTheDocument();
  });
});
