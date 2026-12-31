import { ApiError } from '@/lib/api/fetchApi';
import { authReducer } from '@/features/auth/store/authSlice';
import { consentReducer } from '@/features/consent/store/consentSlice';
import { configureStore } from '@reduxjs/toolkit';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DetailedLoanProduct } from '../../types';
import CreditInformation from './CreditInformation';

const { startApplication, updateApplication, submitApplication, push } = vi.hoisted(() => ({
  startApplication: vi.fn(),
  updateApplication: vi.fn(),
  submitApplication: vi.fn(),
  push: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/lib/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../../api/farmerApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../api/farmerApi')>()),
  startApplication,
  updateApplication,
  submitApplication,
}));

const PRODUCT = { name: 'LP-1', min_amount: 1000, max_amount: 50000 } as DetailedLoanProduct;

function renderForm(draft?: Parameters<typeof CreditInformation>[0]['draft']) {
  const store = configureStore({ reducer: { auth: authReducer, consent: consentReducer } });
  render(
    <Provider store={store}>
      <CreditInformation product={PRODUCT} draft={draft ?? null} />
    </Provider>
  );
}

beforeEach(() => {
  startApplication.mockResolvedValue({ data: { application_id: 'APP-1' } });
  updateApplication.mockResolvedValue({});
  submitApplication.mockResolvedValue({});
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('CreditInformation — Save as Draft (A2C-562)', () => {
  it('saves a draft with only the product when nothing else is entered', async () => {
    renderForm();
    fireEvent.click(screen.getByRole('button', { name: /save as draft/i }));

    await waitFor(() => expect(startApplication).toHaveBeenCalledWith({ loan_product: 'LP-1' }));
    expect(push).toHaveBeenCalledWith('/my-applications');
  });

  it('sends only what the farmer entered, with no default purpose', async () => {
    renderForm();
    fireEvent.change(screen.getByLabelText(/requested amount/i), { target: { value: '25000' } });
    fireEvent.click(screen.getByRole('button', { name: /save as draft/i }));

    await waitFor(() =>
      expect(startApplication).toHaveBeenCalledWith({ loan_product: 'LP-1', requested_amount: 25000 })
    );
  });

  it('updates the draft that already exists when the product has one (409)', async () => {
    startApplication.mockRejectedValue(
      new ApiError('Duplicate', { code: 'DUPLICATE_ENTRY', details: { application_id: 'APP-9' } }, 409)
    );
    renderForm();
    fireEvent.change(screen.getByLabelText(/loan purpose/i), { target: { value: 'Seeds' } });
    fireEvent.click(screen.getByRole('button', { name: /save as draft/i }));

    await waitFor(() =>
      expect(updateApplication).toHaveBeenCalledWith({ application_id: 'APP-9', loan_reason: 'Seeds' })
    );
    expect(push).toHaveBeenCalledWith('/my-applications');
  });

  it('restores a resumed draft and updates it instead of creating another', async () => {
    renderForm({
      application_id: 'APP-5',
      requested_amount: 12000,
      loan_reason: 'Irrigation',
      consent_verified: true,
    } as Parameters<typeof CreditInformation>[0]['draft']);

    expect(screen.getByLabelText(/requested amount/i)).toHaveValue('12000');
    expect(screen.getByLabelText(/loan purpose/i)).toHaveValue('Irrigation');

    fireEvent.click(screen.getByRole('button', { name: /submit application/i }));
    await waitFor(() => expect(submitApplication).toHaveBeenCalledWith('APP-5'));
    expect(startApplication).not.toHaveBeenCalled();
    expect(updateApplication).toHaveBeenCalledWith({
      application_id: 'APP-5',
      requested_amount: 12000,
      loan_reason: 'Irrigation',
    });
  });

  it('shows the error and stays on the page when saving fails (500)', async () => {
    startApplication.mockRejectedValue(new ApiError('Server error', null, 500));
    renderForm();
    fireEvent.click(screen.getByRole('button', { name: /save as draft/i }));

    expect(await screen.findByText('Server error')).toBeInTheDocument();
    expect(updateApplication).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it('rejects an amount that is not a plain number instead of reading part of it', async () => {
    renderForm();
    fireEvent.change(screen.getByLabelText(/requested amount/i), { target: { value: '1.2.3' } });
    fireEvent.click(screen.getByRole('button', { name: /save as draft/i }));

    await waitFor(() => expect(screen.queryByRole('button', { name: /save as draft/i })).toBeEnabled());
    expect(startApplication).not.toHaveBeenCalled();
  });

  it('does not pretend to save a cleared amount on a resumed draft', async () => {
    renderForm({ application_id: 'APP-5', requested_amount: 12000, loan_reason: 'Irrigation' } as Parameters<typeof CreditInformation>[0]['draft']);
    fireEvent.change(screen.getByLabelText(/requested amount/i), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /save as draft/i }));

    expect(await screen.findByText(/saved amount cannot be cleared/i)).toBeInTheDocument();
    expect(updateApplication).not.toHaveBeenCalled();
  });

  it('requires a purpose to submit, so a stale saved purpose is never sent on', async () => {
    renderForm({ application_id: 'APP-5', requested_amount: 12000, loan_reason: 'Irrigation', consent_verified: true } as Parameters<typeof CreditInformation>[0]['draft']);
    fireEvent.change(screen.getByLabelText(/loan purpose/i), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /submit application/i }));

    await waitFor(() => expect(submitApplication).not.toHaveBeenCalled());
    expect(updateApplication).not.toHaveBeenCalled();
  });
});
