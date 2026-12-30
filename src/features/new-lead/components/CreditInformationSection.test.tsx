import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newLeadService } from '../api/newLead.service';
import { newLeadReducer, setLeadVerificationOutcome } from '../store/newLeadSlice';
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

function renderSection(status = 'New', isTerminal = false) {
  const store = configureStore({ reducer: { newLead: newLeadReducer } });
  store.dispatch(setLeadVerificationOutcome({ status, isTerminal }));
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

  it('offers + Add link to loan discovery while the lead has no credit entry', async () => {
    vi.mocked(newLeadService.getCreditInfo).mockResolvedValue([]);
    renderSection();
    expect(await screen.findByText('No credit information added yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '+ Add' })).toHaveAttribute(
      'href',
      '/loan-discovery?leadId=LD-1'
    );
    expect(screen.queryByRole('link', { name: 'Edit credit information' })).not.toBeInTheDocument();
  });

  it('hides + Add once an entry exists and links Edit to loan discovery with creditInfoId', async () => {
    vi.mocked(newLeadService.getCreditInfo).mockResolvedValue([entry]);
    renderSection();
    expect(await screen.findByText('Crop Loan — Demo Bank')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '+ Add' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Edit credit information' })).toHaveAttribute(
      'href',
      '/loan-discovery?leadId=LD-1&creditInfoId=CI-1'
    );
  });

  it('falls back to the loan type for an entry without a product', async () => {
    vi.mocked(newLeadService.getCreditInfo).mockResolvedValue([{ ...entry, loan_product: null }]);
    renderSection();
    expect(await screen.findByText('Input loan (seeds and agrochemicals)')).toBeInTheDocument();
  });

  it('removes Edit and Add once the lead is finalized', async () => {
    vi.mocked(newLeadService.getCreditInfo).mockResolvedValue([entry]);
    renderSection('Rejected', true);
    expect(await screen.findByText('Crop Loan — Demo Bank')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Edit credit information' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '+ Add' })).not.toBeInTheDocument();
  });
});
