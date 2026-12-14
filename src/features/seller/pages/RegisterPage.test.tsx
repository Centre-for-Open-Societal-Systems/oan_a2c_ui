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
// Stands in for the address card: one button fills the street (and the website, when given).
vi.mock('@/features/seller/components/register/RegisteredAddressSection', () => ({
  RegisteredAddressSection: (props: { onChange: (fields: Record<string, string>) => void }) => (
    <>
      <button type="button" onClick={() => props.onChange({ registered_street: '  Bole Road  ' })}>
        Fill address
      </button>
      <button type="button" onClick={() => props.onChange({ registered_street: 'B' })}>
        Fill short address
      </button>
    </>
  ),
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

const fillOrganisation = (name = 'Demo Bank', entityType = 'Bank') => {
  fireEvent.change(screen.getByPlaceholderText('Enter Legal entity name'), { target: { value: name } });
  fireEvent.change(screen.getByPlaceholderText('Enter Entity type'), { target: { value: entityType } });
};

const submitForm = () => {
  const submit = screen.getByRole('button', { name: /Register Organization/ });
  fireEvent.submit(submit.closest('form')!);
};

const submitWithTaxNumber = (value: string) => {
  render(<RegisterPage />);
  fillOrganisation();
  fireEvent.click(screen.getByRole('button', { name: 'Fill address' }));
  fireEvent.change(screen.getByPlaceholderText('Enter Tax registration number'), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Complete contact details' }));
  const submit = screen.getByRole('button', { name: /Register Organization/ });
  fireEvent.submit(submit.closest('form')!);
};

describe('RegisterPage field lengths (A2C-595)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dispatch.mockResolvedValue({ type: 'register' });
  });

  const completeAndSubmit = () => {
    fireEvent.change(screen.getByPlaceholderText('Enter Tax registration number'), { target: { value: '0012345678' } });
    fireEvent.click(screen.getByRole('button', { name: 'Complete contact details' }));
    submitForm();
  };

  it('does not register a one-character Legal entity name, and says so under the field', () => {
    render(<RegisterPage />);
    fillOrganisation('A');
    fireEvent.click(screen.getByRole('button', { name: 'Fill address' }));
    completeAndSubmit();

    expect(screen.getByText('Legal entity name must be 2–140 characters.')).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith('Please correct the highlighted fields.');
    expect(registerBank).not.toHaveBeenCalled();
  });

  it('does not register a name made only of spaces', () => {
    render(<RegisterPage />);
    fillOrganisation('     ');
    fireEvent.click(screen.getByRole('button', { name: 'Fill address' }));
    completeAndSubmit();

    expect(screen.getByText('Legal entity name is required.')).toBeInTheDocument();
    expect(registerBank).not.toHaveBeenCalled();
  });

  it('does not register a one-character Street address', () => {
    render(<RegisterPage />);
    fillOrganisation();
    fireEvent.click(screen.getByRole('button', { name: 'Fill short address' }));
    completeAndSubmit();

    expect(toast.error).toHaveBeenCalledWith('Please correct the highlighted fields.');
    expect(registerBank).not.toHaveBeenCalled();
  });

  it('registers without a Brand / display name or a Website', async () => {
    render(<RegisterPage />);
    fillOrganisation();
    fireEvent.click(screen.getByRole('button', { name: 'Fill address' }));
    completeAndSubmit();

    await waitFor(() => expect(registerBank).toHaveBeenCalledTimes(1));
    expect(registerBank.mock.calls[0]?.[0]).toMatchObject({ brand_name: '', website: null });
  });

  it('sends the trimmed values, including the Brand / display name', async () => {
    render(<RegisterPage />);
    fillOrganisation('  Demo Bank  ', '  Bank ');
    fireEvent.change(screen.getByPlaceholderText('Enter if different from legal name'), { target: { value: ' Demo ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Fill address' }));
    completeAndSubmit();

    await waitFor(() => expect(registerBank).toHaveBeenCalledTimes(1));
    expect(registerBank.mock.calls[0]?.[0]).toMatchObject({
      bank_name: 'Demo Bank',
      brand_name: 'Demo',
      entity_type: 'Bank',
      registered_street: 'Bole Road',
    });
  });
});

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
