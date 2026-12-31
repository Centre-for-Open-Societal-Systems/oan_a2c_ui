import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FarmerLoanApplication } from '../../types';
import ApplyLoanClient from './ApplyLoanClient';

const { getProduct, getApplication } = vi.hoisted(() => ({ getProduct: vi.fn(), getApplication: vi.fn() }));

vi.mock('../../api/farmerApi', () => ({ getProduct, getApplication }));
vi.mock('./ApplicationHeader', () => ({ default: () => <div>header</div> }));
vi.mock('./ConsentManagement', () => ({ default: () => <div>consent-step</div> }));
vi.mock('./CreditInformation', () => ({
  default: ({ draft }: { draft?: FarmerLoanApplication | null }) => <div>credit-step {draft?.application_id ?? 'new'}</div>,
}));

const draft = (over: Partial<FarmerLoanApplication> = {}) =>
  ({ application_id: 'APP-1', loan_product: 'LP-1', consent_verified: false, ...over }) as FarmerLoanApplication;

beforeEach(() => getProduct.mockResolvedValue({ data: { product: { name: 'LP-1' } } }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('ApplyLoanClient — resuming a draft (A2C-562)', () => {
  it('opens the saved draft and still asks for consent when it no longer stands', async () => {
    getApplication.mockResolvedValue({ data: draft() });
    render(<ApplyLoanClient productId="LP-1" draftId="APP-1" />);

    expect(await screen.findByText('credit-step APP-1')).toBeInTheDocument();
    expect(screen.getByText('consent-step')).toBeInTheDocument();
  });

  it('skips the consent step when the saved consent is still verified', async () => {
    getApplication.mockResolvedValue({ data: draft({ consent_verified: true }) });
    render(<ApplyLoanClient productId="LP-1" draftId="APP-1" />);

    expect(await screen.findByText('credit-step APP-1')).toBeInTheDocument();
    expect(screen.queryByText('consent-step')).not.toBeInTheDocument();
  });

  it('refuses a draft that belongs to a different product', async () => {
    getApplication.mockResolvedValue({ data: draft({ loan_product: 'LP-OTHER' }) });
    render(<ApplyLoanClient productId="LP-1" draftId="APP-1" />);

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not open this draft/i);
    expect(screen.queryByText(/credit-step/)).not.toBeInTheDocument();
  });

  it('shows an error, not a blank form, when the draft cannot be loaded', async () => {
    getApplication.mockRejectedValue(new Error('boom'));
    render(<ApplyLoanClient productId="LP-1" draftId="APP-1" />);

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not open this draft/i);
    await waitFor(() => expect(screen.queryByText(/credit-step/)).not.toBeInTheDocument());
  });

  it('shows the normal blank form when no draft is named', async () => {
    render(<ApplyLoanClient productId="LP-1" />);

    expect(await screen.findByText('credit-step new')).toBeInTheDocument();
    expect(getApplication).not.toHaveBeenCalled();
  });
});
