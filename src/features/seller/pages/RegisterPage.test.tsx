import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from '@/lib/toast';
import { TAX_REGISTRATION_NUMBER_ERROR } from '@/lib/validation/taxRegistration';
import RegisterPage from './RegisterPage';

const { registerBank, dispatch } = vi.hoisted(() => ({
  registerBank: Object.assign(
    vi.fn((payload: unknown) => ({ type: 'register', payload })),
    { fulfilled: { match: () => false }, rejected: { match: () => false } }
  ),
  dispatch: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }) }));
vi.mock('react-redux', () => ({
  useDispatch: () => dispatch,
  useSelector: (selector: () => unknown) => selector(),
}));
vi.mock('@/features/auth/logout', () => ({ performGlobalLogout: vi.fn() }));
vi.mock('@/features/auth/store/authSlice', () => ({
  selectAuthStatus: () => 'succeeded',
  selectUser: () => null,
}));
vi.mock('@/features/seller/store/onboardingSlice', () => ({
  registerBank,
  selectOnboardingRegistrationError: () => null,
  selectOnboardingRegistrationStatus: () => 'idle',
}));
vi.mock('@/lib/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/features/seller/components/register/RegisteredAddressSection', () => ({
  RegisteredAddressSection: () => null,
}));
// Stands in for filling a valid phone number and ticking the agreement.
vi.mock('@/features/seller/components/register/ContactDetailsSection', () => ({
  ContactDetailsSection: (props: {
    setIsAgreed: (agreed: boolean) => void;
    onPhoneValidityChange?: (valid: boolean) => void;
  }) => (
    <button
      type="button"
      onClick={() => {
        props.setIsAgreed(true);
        props.onPhoneValidityChange?.(true);
      }}
    >
      Complete contact details
    </button>
  ),
}));

const submitWithTaxNumber = (value: string) => {
  render(<RegisterPage />);
  fireEvent.change(screen.getByPlaceholderText('Enter Tax registration number'), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Complete contact details' }));
  const submit = screen.getByRole('button', { name: /Register Organization/ });
  fireEvent.submit(submit.closest('form')!);
};

describe('RegisterPage tax registration number', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dispatch.mockResolvedValue({ type: 'register' });
  });

  it('does not register when fewer than 9 digits remain', () => {
    submitWithTaxNumber('12-345678*');

    expect(toast.error).toHaveBeenCalledWith(TAX_REGISTRATION_NUMBER_ERROR);
    expect(screen.getByText(TAX_REGISTRATION_NUMBER_ERROR)).toBeInTheDocument();
    expect(registerBank).not.toHaveBeenCalled();
  });

  it('sends the digits as a string, keeping leading zeros', async () => {
    submitWithTaxNumber(' 0012345678');

    await waitFor(() => expect(registerBank).toHaveBeenCalledTimes(1));
    expect(registerBank.mock.calls[0]?.[0]).toMatchObject({ bank_code: '0012345678' });
  });
});
