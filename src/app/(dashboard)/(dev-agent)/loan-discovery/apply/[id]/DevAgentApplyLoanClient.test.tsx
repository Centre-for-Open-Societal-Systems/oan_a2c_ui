import { getProduct } from '@/features/(farmer-application)/api/farmerApi';
import { newLeadService } from '@/features/new-lead/api/newLead.service';
import { newLeadReducer } from '@/features/new-lead/store/newLeadSlice';
import { ApiError } from '@/lib/api/fetchApi';
import { configureStore } from '@reduxjs/toolkit';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DevAgentApplyLoanClient from './DevAgentApplyLoanClient';

const mockPush = vi.fn();
let mockSearchParams = new URLSearchParams('leadId=LD-1');

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => mockSearchParams,
}));

vi.mock('@/features/(farmer-application)/api/farmerApi', () => ({
  getProduct: vi.fn(),
}));

vi.mock('@/features/new-lead/api/newLead.service', () => ({
  newLeadService: {
    getCreditInfo: vi.fn(),
    addCreditInfo: vi.fn(),
    updateCreditInfo: vi.fn(),
    getActivities: vi.fn(),
  },
}));

const PRODUCT = {
  name: 'PROD-1',
  product_name: 'Crop Input Loan',
  bank: 'Demo Bank',
  min_amount: 10000,
  max_amount: 500000,
  min_interest_rate: 10,
  max_interest_rate: 12,
  min_tenure_months: 6,
  max_tenure_months: 12,
  loan_type: 'Crop Input',
  status: 'Active',
};

function renderPage() {
  const store = configureStore({ reducer: { newLead: newLeadReducer } });
  render(
    <Provider store={store}>
      <DevAgentApplyLoanClient productId="PROD-1" />
    </Provider>,
  );
}

describe('DevAgentApplyLoanClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams('leadId=LD-1');
    vi.mocked(getProduct).mockResolvedValue({ data: { product: PRODUCT } } as never);
    vi.mocked(newLeadService.getActivities).mockResolvedValue({ timeline: [] } as never);
  });

  afterEach(cleanup);

  it('shows full loan details and calls addCreditInfo on submit', async () => {
    vi.mocked(newLeadService.addCreditInfo).mockResolvedValue({ name: 'CI-NEW' } as never);

    renderPage();

    expect(await screen.findByText('Crop Input Loan')).toBeInTheDocument();
    expect(screen.getByLabelText(/requested amount/i)).toHaveValue(null);

    fireEvent.change(screen.getByLabelText(/requested amount/i), {
      target: { value: '10000' },
    });
    fireEvent.change(screen.getByLabelText(/purpose message/i), {
      target: { value: 'Fertilizer and seeds' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^submit$/i }));

    await waitFor(() => {
      expect(newLeadService.addCreditInfo).toHaveBeenCalledWith({
        lead_id: 'LD-1',
        loan_product: 'PROD-1',
        loan_amount: 10000,
        purpose_message: 'Fertilizer and seeds',
      });
    });
    expect(mockPush).toHaveBeenCalledWith('/leads/LD-1');
  });

  it('pre-fills existing entry and calls updateCreditInfo when creditInfoId is present', async () => {
    mockSearchParams = new URLSearchParams('leadId=LD-1&creditInfoId=CI-1');
    vi.mocked(newLeadService.getCreditInfo).mockResolvedValue([
      {
        name: 'CI-1',
        loan_type: 'Crop Input',
        loan_amount: 25000,
        purpose_message: 'Existing purpose',
        loan_product: 'OLD-PROD',
      },
    ]);
    vi.mocked(newLeadService.updateCreditInfo).mockRejectedValue(
      new ApiError('refused', {
        message: 'Credit information cannot be edited because a loan application exists for this lead.',
      }),
    );

    renderPage();

    expect(await screen.findByText('Crop Input Loan')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByLabelText(/requested amount/i)).toHaveValue(25000);
    });

    fireEvent.click(screen.getByRole('button', { name: /update & submit/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Credit information cannot be edited because a loan application exists for this lead.',
    );
    expect(newLeadService.updateCreditInfo).toHaveBeenCalledWith({
      lead_id: 'LD-1',
      credit_info_id: 'CI-1',
      loan_product: 'PROD-1',
      loan_amount: 25000,
      purpose_message: 'Existing purpose',
    });
  });
});
