import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from '@/lib/toast';
import { TAX_REGISTRATION_NUMBER_ERROR } from '@/lib/validation/taxRegistration';
import RegisterPage from './RegisterPage';

const { registerBank, dispatch, registration } = vi.hoisted(() => ({
  registerBank: Object.assign(
    vi.fn((payload: unknown) => ({ type: 'register', payload })),
    { fulfilled: { match: () => false }, rejected: { match: () => false } }
  ),
  dispatch: vi.fn(),
  registration: {
    fieldErrors: {} as Record<string, string>,
    contact: null as { email: string; phone: string } | null,
    status: 'succeeded' as 'idle' | 'loading' | 'succeeded' | 'failed',
  },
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
  fetchAccountContact: () => ({ type: 'account' }),
  selectAccountContact: () => registration.contact,
  selectAccountContactStatus: () => registration.status,
  selectOnboardingRegistrationError: () => null,
  selectOnboardingRegistrationFieldErrors: () => registration.fieldErrors,
  selectOnboardingRegistrationStatus: () => 'idle',
}));
vi.mock('@/lib/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
// Stands in for the address card: one button fills the street (and the website, when given).
vi.mock('@/features/seller/components/register/RegisteredAddressSection', () => ({
  RegisteredAddressSection: (props: { onChange: (fields: Record<string, string>) => void }) => (
    <>
      <button type="button" onClick={() => props.onChange({ registered_region: 'Addis Ababa', registered_zone: 'Zone 1', registered_street: '  Bole Road  ', registered_postal_code: ' 1000 ' })}>
        Fill address
      </button>
      <button type="button" onClick={() => props.onChange({ registered_region: 'Addis Ababa', registered_zone: 'Zone 1', registered_street: 'B', registered_postal_code: '1000' })}>
        Fill short address
      </button>
      <button type="button" onClick={() => props.onChange({ registered_region: 'Addis Ababa', registered_zone: 'Zone 1', registered_street: 'Bole Road', registered_postal_code: '12AB' })}>
        Fill bad postal code
      </button>
      <button type="button" onClick={() => props.onChange({ registered_region: 'Addis Ababa', registered_zone: 'Zone 1', registered_street: 'Bole Road', registered_postal_code: '1000', website: 'abc' })}>
        Fill bad website
      </button>
    </>
  ),
}));
// Stands in for filling a valid phone number and ticking the agreement.
vi.mock('@/features/seller/components/register/ContactDetailsSection', () => ({
  ContactDetailsSection: (props: {
    fields: { registered_email: string; registered_phone: string };
    errors?: Record<string, string>;
    isEmailLocked?: boolean;
    isPhoneLocked?: boolean;
    isLoading?: boolean;
    setIsAgreed: (agreed: boolean) => void;
    onPhoneValidityChange?: (valid: boolean) => void;
  }) => (
    <div>
      <p data-testid="contact">{JSON.stringify({ email: props.fields.registered_email, phone: props.fields.registered_phone, isEmailLocked: props.isEmailLocked, isPhoneLocked: props.isPhoneLocked, isLoading: props.isLoading })}</p>
      {props.errors?.registered_email && <p>{props.errors.registered_email}</p>}
      {props.errors?.registered_phone && <p>{props.errors.registered_phone}</p>}
      <button
        type="button"
        onClick={() => {
          props.setIsAgreed(true);
          props.onPhoneValidityChange?.(true);
        }}
      >
        Complete contact details
      </button>
    </div>
  ),
}));

const contact = () => JSON.parse(screen.getByTestId('contact').textContent ?? '{}') as {
  email: string;
  phone: string;
  isEmailLocked: boolean;
  isPhoneLocked: boolean;
  isLoading: boolean;
};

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

/** Sets what the account holds, as the thunk would have stored it. */
const setAccount = (email: string, phone: string) => {
  registration.contact = { email, phone };
  registration.status = 'succeeded';
};

describe('RegisterPage contact details from the account (A2C-596)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    registration.fieldErrors = {};
    registration.contact = null;
    registration.status = 'succeeded';
    dispatch.mockResolvedValue({ type: 'register' });
    setAccount('admin@bank.com', '+251911223344');
  });

  it('fills the work email and phone from the account and locks them', async () => {
    render(<RegisterPage />);

    await waitFor(() => expect(contact().isEmailLocked).toBe(true));
    expect(contact()).toMatchObject({ email: 'admin@bank.com', phone: '+251911223344', isPhoneLocked: true, isLoading: false });
  });

  it('shows a loading state until the account has been read', async () => {
    registration.contact = null;
    registration.status = 'loading';
    render(<RegisterPage />);

    expect(contact().isLoading).toBe(true);
  });

  it('leaves a value the account does not have for the person to enter', async () => {
    setAccount('', '+251911223344');
    render(<RegisterPage />);

    await waitFor(() => expect(contact().isPhoneLocked).toBe(true));
    expect(contact()).toMatchObject({ email: '', isEmailLocked: false });
  });

  it('leaves both editable when the account cannot be read', async () => {
    registration.contact = null;
    registration.status = 'failed';
    render(<RegisterPage />);

    await waitFor(() => expect(contact().isLoading).toBe(false));
    expect(contact()).toMatchObject({ isEmailLocked: false, isPhoneLocked: false });
  });

  it('sends the account email and phone exactly as they came, with the phone in international format', async () => {
    render(<RegisterPage />);
    await waitFor(() => expect(contact().isPhoneLocked).toBe(true));
    fillOrganisation();
    fireEvent.click(screen.getByRole('button', { name: 'Fill address' }));
    fireEvent.change(screen.getByPlaceholderText('Enter Tax registration number'), { target: { value: '0012345678' } });
    fireEvent.click(screen.getByRole('button', { name: 'Complete contact details' }));
    submitForm();

    await waitFor(() => expect(registerBank).toHaveBeenCalledTimes(1));
    expect(registerBank.mock.calls[0]?.[0]).toMatchObject({
      registered_email: 'admin@bank.com',
      registered_phone: '+251911223344',
    });
  });

  it('shows a message the API sends for the email or phone, in its own words', async () => {
    registration.fieldErrors = {
      registered_email: 'Work email must match your account email.',
      registered_phone: 'Phone number must match your account phone number.',
    };
    render(<RegisterPage />);

    expect(await screen.findByText('Work email must match your account email.')).toBeInTheDocument();
    expect(screen.getByText('Phone number must match your account phone number.')).toBeInTheDocument();
  });
});

describe('RegisterPage postal code and website (A2C-596)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    registration.fieldErrors = {};
    registration.contact = null;
    registration.status = 'succeeded';
    dispatch.mockResolvedValue({ type: 'register' });
    setAccount('admin@bank.com', '+251911223344');
  });

  const submitWith = async (fillButton: string) => {
    render(<RegisterPage />);
    await waitFor(() => expect(contact().isLoading).toBe(false));
    fillOrganisation();
    fireEvent.click(screen.getByRole('button', { name: fillButton }));
    fireEvent.change(screen.getByPlaceholderText('Enter Tax registration number'), { target: { value: '0012345678' } });
    fireEvent.click(screen.getByRole('button', { name: 'Complete contact details' }));
    submitForm();
  };

  it('does not register an invalid postal code', async () => {
    await submitWith('Fill bad postal code');

    expect(toast.error).toHaveBeenCalledWith('Please correct the highlighted fields.');
    expect(registerBank).not.toHaveBeenCalled();
  });

  it('does not register an invalid website', async () => {
    await submitWith('Fill bad website');

    expect(toast.error).toHaveBeenCalledWith('Please correct the highlighted fields.');
    expect(registerBank).not.toHaveBeenCalled();
  });

  it('registers valid data and sends the trimmed postal code', async () => {
    await submitWith('Fill address');

    await waitFor(() => expect(registerBank).toHaveBeenCalledTimes(1));
    expect(registerBank.mock.calls[0]?.[0]).toMatchObject({ registered_postal_code: '1000' });
  });
});

describe('RegisterPage field lengths (A2C-595)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    registration.fieldErrors = {};
    registration.contact = null;
    registration.status = 'succeeded';
    dispatch.mockResolvedValue({ type: 'register' });
    setAccount('admin@bank.com', '+251911223344');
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
    registration.fieldErrors = {};
    registration.contact = null;
    registration.status = 'succeeded';
    dispatch.mockResolvedValue({ type: 'register' });
    setAccount('admin@bank.com', '+251911223344');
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
