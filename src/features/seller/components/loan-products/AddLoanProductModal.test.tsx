import { authReducer } from '@/features/auth/store/authSlice';
import { sellerProductsReducer } from '@/features/seller/store/loanProductsSlice';
import { configureStore } from '@reduxjs/toolkit';
import { configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AddLoanProductModal } from './AddLoanProductModal';

configure({ asyncUtilTimeout: 5000 });

const {
  createProduct, listProducts, getDashboardStats,
  getCategories, getTags, getAttributes, setProductCategories,
} = vi.hoisted(() => ({
  createProduct: vi.fn(),
  listProducts: vi.fn(),
  getDashboardStats: vi.fn(),
  getCategories: vi.fn(),
  getTags: vi.fn(),
  getAttributes: vi.fn(),
  setProductCategories: vi.fn(),
}));

vi.mock('@/features/seller/api/loan-products.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/seller/api/loan-products.service')>();
  return {
    ...actual,
    loanProductsService: { ...actual.loanProductsService, createProduct, listProducts, getDashboardStats },
  };
});

vi.mock('@/features/seller/api/taxonomy.service', () => ({
  taxonomyService: {
    getCategories,
    getTags,
    getAttributes,
    setProductCategories,
    setProductTags: vi.fn(),
    setProductAttributes: vi.fn(),
  },
}));

const REQUIRED_MESSAGES = {
  name: 'Product name is required.',
  loanType: 'Loan Type is required.',
  minRate: 'Minimum interest rate is required.',
  maxAmount: 'Maximum amount is required.',
  tenure: 'Tenure is required.',
} as const;
type MandatoryField = keyof typeof REQUIRED_MESSAGES;

function renderModal() {
  const store = configureStore({ reducer: { sellerProducts: sellerProductsReducer, auth: authReducer } });
  render(
    <Provider store={store}>
      <AddLoanProductModal isOpen onClose={() => {}} />
    </Provider>,
  );
  return store;
}

const createButton = () => screen.getByRole('button', { name: /Create & Publish/ });
const loanTypeDropdown = () => screen.getByRole('button', { name: /Loan Type/ });

async function chooseLoanType() {
  fireEvent.click(loanTypeDropdown());
  fireEvent.click(await screen.findByText('Seed Loans'));
}

/** Fills every mandatory field except `skip`. */
async function fillForm(skip?: MandatoryField) {
  if (skip !== 'name') fireEvent.change(screen.getByLabelText(/^Product Name/), { target: { value: 'Test Loan' } });
  if (skip !== 'minRate') fireEvent.change(screen.getByLabelText(/^Min Interest rate/), { target: { value: '5' } });
  if (skip !== 'maxAmount') fireEvent.change(screen.getByLabelText(/^Max amount/), { target: { value: '50000' } });
  if (skip !== 'tenure') fireEvent.change(screen.getByLabelText(/^Tenure/), { target: { value: '12' } });
  if (skip !== 'loanType') await chooseLoanType();
}

describe('AddLoanProductModal — mandatory fields (A2C-570)', () => {
  beforeEach(() => {
    createProduct.mockReset().mockResolvedValue({ data: { product_ids: ['LP-0001'] } });
    listProducts.mockReset().mockResolvedValue({ data: [] });
    getDashboardStats.mockReset().mockResolvedValue({ data: null });
    setProductCategories.mockReset().mockResolvedValue({ data: null });
    getCategories.mockReset().mockResolvedValue({ data: [{ term_id: 'seed', term_name: 'Seed Loans' }] });
    getTags.mockReset().mockResolvedValue({ data: [] });
    getAttributes.mockReset().mockResolvedValue({ data: [] });
  });

  async function openModal() {
    const store = renderModal();
    await screen.findByRole('dialog');
    await waitFor(() => expect(store.getState().sellerProducts.taxonomyStatus).toBe('succeeded'));
    return store;
  }

  it('shows an error under every mandatory field when submitted empty, and sends no request', async () => {
    await openModal();

    fireEvent.click(createButton());

    for (const message of Object.values(REQUIRED_MESSAGES)) {
      expect(await screen.findByText(message)).toBeInTheDocument();
    }
    expect(createProduct).not.toHaveBeenCalled();
  });

  it.each<[string, MandatoryField]>([
    ['Product Name', 'name'],
    ['Loan Type', 'loanType'],
    ['Min Interest rate', 'minRate'],
    ['Max amount', 'maxAmount'],
    ['Tenure', 'tenure'],
  ])('with only %s left empty, shows that error alone and sends no request', async (_label, field) => {
    await openModal();
    await fillForm(field);

    fireEvent.click(createButton());

    expect(await screen.findByText(REQUIRED_MESSAGES[field])).toBeInTheDocument();
    const shown = screen.queryAllByRole('alert').map((node) => node.textContent);
    expect(shown).toEqual([REQUIRED_MESSAGES[field]]);
    expect(createProduct).not.toHaveBeenCalled();
  });

  it('puts the Loan Type error under the dropdown and announces it', async () => {
    await openModal();

    fireEvent.click(createButton());

    const message = await screen.findByText(REQUIRED_MESSAGES.loanType);
    expect(message).toHaveAttribute('role', 'alert');
    expect(loanTypeDropdown()).toHaveAttribute('aria-invalid', 'true');
    expect(loanTypeDropdown()).toHaveAttribute('aria-describedby', message.id);
  });

  it('clears the Loan Type error as soon as a type is chosen', async () => {
    await openModal();
    fireEvent.click(createButton());
    expect(await screen.findByText(REQUIRED_MESSAGES.loanType)).toBeInTheDocument();

    await chooseLoanType();

    expect(screen.queryByText(REQUIRED_MESSAGES.loanType)).not.toBeInTheDocument();
    expect(loanTypeDropdown()).not.toHaveAttribute('aria-invalid');
    expect(within(loanTypeDropdown()).queryByText('Select Loan Type')).not.toBeInTheDocument();
  });

  it('clears a text field error when the field is filled in', async () => {
    await openModal();
    fireEvent.click(createButton());
    expect(await screen.findByText(REQUIRED_MESSAGES.tenure)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^Tenure/), { target: { value: '12' } });

    expect(screen.queryByText(REQUIRED_MESSAGES.tenure)).not.toBeInTheDocument();
  });

  it('creates the product with the chosen Loan Type in the payload once everything is filled', async () => {
    await openModal();
    await fillForm();

    fireEvent.click(createButton());

    await waitFor(() => expect(createProduct).toHaveBeenCalledTimes(1));
    expect(createProduct).toHaveBeenCalledWith(
      expect.objectContaining({
        product_name: 'Test Loan',
        min_interest_rate: 5,
        max_amount: 50000,
        tenure_months: 12,
        categories: ['seed'],
      }),
    );
    expect(setProductCategories).not.toHaveBeenCalled();
  });
});
