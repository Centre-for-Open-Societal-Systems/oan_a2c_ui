import { sellerOnboardingReducer } from '@/features/seller/store/onboardingSlice';
import { MAX_PDF_BYTES, PDF_TOO_LARGE_MESSAGE } from '@/features/seller/utils/pdf-validation';
import { configureStore } from '@reduxjs/toolkit';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OrganisationDocumentsCard } from './OrganisationDocumentsCard';

const { serviceMock } = vi.hoisted(() => ({
  serviceMock: { uploadKycDocument: vi.fn() },
}));

vi.mock('@/features/seller/api/onboarding.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/seller/api/onboarding.service')>();
  return { ...actual, onboardingService: { ...actual.onboardingService, ...serviceMock } };
});

afterEach(() => {
  cleanup();
  serviceMock.uploadKycDocument.mockReset();
});

function renderCard() {
  const store = configureStore({ reducer: { sellerOnboarding: sellerOnboardingReducer } });
  const { container } = render(
    <Provider store={store}>
      <OrganisationDocumentsCard profile={null} />
    </Provider>
  );
  return container.querySelector('input[type="file"]') as HTMLInputElement;
}

describe('OrganisationDocumentsCard — upload size (A2C-564)', () => {
  it('states the same limit it enforces', () => {
    renderCard();
    expect(screen.getByText('PDF only, max 10 MB')).toBeInTheDocument();
  });

  it('refuses a file over the limit at once, with a clear message and no request', () => {
    const input = renderCard();
    const big = new File([new Uint8Array(MAX_PDF_BYTES + 1)], 'tax-certificate.pdf', { type: 'application/pdf' });

    fireEvent.change(input, { target: { files: [big] } });

    expect(screen.getByText(PDF_TOO_LARGE_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /upload pdf/i })).not.toBeInTheDocument();
    expect(serviceMock.uploadKycDocument).not.toHaveBeenCalled();
  });

  it('accepts a file within the limit', () => {
    const input = renderCard();
    const ok = new File([new Uint8Array(1024)], 'tax-certificate.pdf', { type: 'application/pdf' });

    fireEvent.change(input, { target: { files: [ok] } });

    expect(screen.queryByText(PDF_TOO_LARGE_MESSAGE)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /upload pdf/i })).toBeInTheDocument();
  });
});
