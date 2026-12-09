import { ApiError } from '@/lib/api/fetchApi';
import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newLeadService } from '../api/newLead.service';
import { newLeadReducer, setLeadStatus } from '../store/newLeadSlice';
import { CreditInformationSection } from './CreditInformationSection';

vi.mock('next/navigation', () => ({ useParams: () => ({ id: 'LD-1' }) }));
vi.mock('../api/newLead.service', () => ({
  newLeadService: {
    getCreditInfo: vi.fn(),
    updateCreditInfo: vi.fn(),
    addCreditInfo: vi.fn(),
    getActivities: vi.fn(),
  },
}));
vi.mock('@/features/(farmer-application)/api/farmerApi', () => ({
  getCatalog: vi.fn().mockResolvedValue({
    data: {
      products: [{ name: 'P-1', product_name: 'Crop Loan', bank_name: 'Demo Bank', bank: 'B-1' }],
    },
  }),
}));

const entry = {
  name: 'CI-1',
  loan_type: 'Input loan (seeds and agrochemicals)',
  loan_amount: 500000,
  purpose_message: 'Seeds for the season',
  loan_product: 'P-1',
};

function renderSection(status = 'New') {
  const store = configureStore({ reducer: { newLead: newLeadReducer } });
  store.dispatch(setLeadStatus(status));
  render(
    <Provider store={store}>
      <CreditInformationSection />
    </Provider>
  );
}

describe('CreditInformationSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(newLeadService.getActivities).mockResolvedValue({ timeline: [] } as never);
  });

  it('offers + Add while the lead has no credit entry', async () => {
    vi.mocked(newLeadService.getCreditInfo).mockResolvedValue([]);
    renderSection();
    expect(await screen.findByText('No credit information added yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '+ Add' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit credit information' })).not.toBeInTheDocument();
  });

  it('hides + Add once an entry exists and shows the product with its bank', async () => {
    vi.mocked(newLeadService.getCreditInfo).mockResolvedValue([entry]);
    renderSection();
    expect(await screen.findByText('Crop Loan — Demo Bank')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+ Add' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit credit information' })).toBeInTheDocument();
  });

  it('falls back to the loan type for an entry without a product', async () => {
    vi.mocked(newLeadService.getCreditInfo).mockResolvedValue([{ ...entry, loan_product: null }]);
    renderSection();
    expect(await screen.findByText('Input loan (seeds and agrochemicals)')).toBeInTheDocument();
  });

  it('removes Edit and Add once the lead is finalized', async () => {
    vi.mocked(newLeadService.getCreditInfo).mockResolvedValue([entry]);
    renderSection('Processed');
    expect(await screen.findByText('Crop Loan — Demo Bank')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit credit information' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+ Add' })).not.toBeInTheDocument();
  });

  it('shows the backend sentence when an edit is refused', async () => {
    vi.mocked(newLeadService.getCreditInfo).mockResolvedValue([entry]);
    vi.mocked(newLeadService.updateCreditInfo).mockRejectedValue(
      new ApiError('refused', {
        message: 'Credit information cannot be edited because a loan application exists for this lead.',
      })
    );
    renderSection();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit credit information' }));
    expect(await screen.findByText('Edit Credit Information')).toBeInTheDocument();

    const submit = screen.getByRole('button', { name: 'Submit' });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Credit information cannot be edited because a loan application exists for this lead.'
    );
    expect(newLeadService.updateCreditInfo).toHaveBeenCalledWith(
      expect.objectContaining({ lead_id: 'LD-1', credit_info_id: 'CI-1', loan_product: 'P-1', loan_amount: 500000 })
    );
  });
});
