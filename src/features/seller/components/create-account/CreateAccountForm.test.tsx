import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CreateAccountForm } from './CreateAccountForm';

const { dispatch, onboarding } = vi.hoisted(() => ({
  dispatch: vi.fn(),
  onboarding: { status: 'idle', error: null as string | null },
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/store/hooks', () => ({
  useAppDispatch: () => dispatch,
  useAppSelector: (selector: () => unknown) => selector(),
}));
vi.mock('@/features/seller/store/onboardingSlice', () => ({
  clearOnboardingErrors: () => ({ type: 'clear' }),
  registerSeller: Object.assign(
    (payload: unknown) => ({ type: 'register', payload }),
    { fulfilled: { match: () => false } },
  ),
  selectOnboardingRegistrationError: () => onboarding.error,
  selectOnboardingRegistrationStatus: () => onboarding.status,
}));
vi.mock('@/hooks/usePhoneCountries', () => ({ usePhoneCountries: () => [] }));
vi.mock('@/lib/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const MISMATCH = 'Passwords do not match.';
const PASSWORD = 'Str0ng!Pass';

const confirmField = () => screen.getByLabelText(/^Confirm Password/);
const submit = () => fireEvent.click(screen.getByRole('button', { name: /Register Account/ }));
const registrations = () => dispatch.mock.calls.filter(([action]) => action.type === 'register');

const fill = (confirm: string) => {
  fireEvent.change(screen.getByPlaceholderText('First and last name'), { target: { value: 'Abebe Kebede' } });
  fireEvent.change(screen.getByPlaceholderText('Enter phone number'), { target: { value: '911000000' } });
  fireEvent.change(screen.getByPlaceholderText('Enter email id'), { target: { value: 'abebe@bank.com' } });
  fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: PASSWORD } });
  fireEvent.change(confirmField(), { target: { value: confirm } });
};

describe('CreateAccountForm Confirm Password (A2C-594)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    onboarding.status = 'idle';
    onboarding.error = null;
  });

  it('asks for a Confirm Password, marked mandatory', () => {
    render(<CreateAccountForm />);

    expect(screen.getByText('Confirm Password', { selector: 'label' }).textContent).toContain('*');
    expect(confirmField()).toBeRequired();
  });

  it('refuses to register when the two passwords differ, and marks the field invalid', () => {
    render(<CreateAccountForm />);
    fill('Different1!');
    submit();

    expect(screen.getByRole('alert')).toHaveTextContent(MISMATCH);
    expect(confirmField()).toHaveAttribute('aria-invalid', 'true');
    expect(confirmField()).toHaveAccessibleDescription(MISMATCH);
    expect(registrations()).toHaveLength(0);
  });

  it('does not register with Confirm Password left empty', () => {
    render(<CreateAccountForm />);
    fill('');
    submit();

    expect(confirmField()).toBeInvalid();
    expect(registrations()).toHaveLength(0);
  });

  it('clears the error once the field is corrected, then registers without confirm_password', async () => {
    render(<CreateAccountForm />);
    fill('Different1!');
    submit();

    fireEvent.change(confirmField(), { target: { value: PASSWORD } });
    expect(screen.queryByText(MISMATCH)).not.toBeInTheDocument();
    expect(confirmField()).not.toHaveAttribute('aria-invalid');

    submit();

    await waitFor(() => expect(registrations()).toHaveLength(1));
    expect(registrations()[0]?.[0].payload).toEqual({
      email: 'abebe@bank.com',
      full_name: 'Abebe Kebede',
      password: PASSWORD,
      phone_number: '+251911000000',
    });
  });

  it('shows and hides each password field on its own', () => {
    render(<CreateAccountForm />);
    const passwordField = screen.getByLabelText(/^Password/);

    fireEvent.click(screen.getByRole('button', { name: 'Show confirm password' }));
    expect(confirmField()).toHaveAttribute('type', 'text');
    expect(passwordField).toHaveAttribute('type', 'password');

    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hide confirm password' }));
    expect(passwordField).toHaveAttribute('type', 'text');
    expect(confirmField()).toHaveAttribute('type', 'password');
  });

  it('refuses paste into Confirm Password (A2C-602)', () => {
    render(<CreateAccountForm />);

    // fireEvent returns false when the default action was prevented.
    expect(fireEvent.paste(confirmField())).toBe(false);
  });

  it('disables the button while registering', () => {
    onboarding.status = 'loading';
    render(<CreateAccountForm />);

    expect(screen.getByRole('button', { name: /Registering/ })).toBeDisabled();
  });

  it('shows a server error without blaming the Confirm Password field', () => {
    onboarding.error = 'This email is already registered.';
    render(<CreateAccountForm />);

    expect(screen.getByRole('alert')).toHaveTextContent('This email is already registered.');
    expect(confirmField()).not.toHaveAttribute('aria-invalid');
  });
});
