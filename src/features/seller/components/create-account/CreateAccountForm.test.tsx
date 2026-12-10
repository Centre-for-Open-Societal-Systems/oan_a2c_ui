import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CreateAccountForm } from './CreateAccountForm';

const { dispatch } = vi.hoisted(() => ({ dispatch: vi.fn() }));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/store/hooks', () => ({
  useAppDispatch: () => dispatch,
  useAppSelector: () => null,
}));
vi.mock('@/features/seller/store/onboardingSlice', () => ({
  clearOnboardingErrors: () => ({ type: 'clear' }),
  registerSeller: Object.assign(() => ({ type: 'register' }), { fulfilled: { match: () => false } }),
  selectOnboardingRegistrationError: () => null,
  selectOnboardingRegistrationStatus: () => 'idle',
}));
vi.mock('@/hooks/usePhoneCountries', () => ({ usePhoneCountries: () => [] }));
vi.mock('@/lib/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const fill = (confirm: string) => {
  fireEvent.change(screen.getByPlaceholderText('First and last name'), { target: { value: 'Abebe Kebede' } });
  fireEvent.change(screen.getByPlaceholderText('Enter phone number'), { target: { value: '911000000' } });
  fireEvent.change(screen.getByPlaceholderText('Enter email id'), { target: { value: 'abebe@bank.com' } });
  const [password, confirmField] = screen.getAllByPlaceholderText('••••••••');
  fireEvent.change(password!, { target: { value: 'Str0ng!Pass' } });
  fireEvent.change(confirmField!, { target: { value: confirm } });
};

describe('CreateAccountForm Confirm Password (A2C-594)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('asks for a Confirm Password, marked mandatory', () => {
    render(<CreateAccountForm />);

    expect(screen.getByText('Confirm Password', { selector: 'label' }).textContent).toContain('*');
  });

  it('refuses to register when the two passwords differ', () => {
    render(<CreateAccountForm />);
    fill('Different1!');
    fireEvent.click(screen.getByRole('button', { name: /Register Account/ }));

    expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
    expect(dispatch).not.toHaveBeenCalledWith({ type: 'register' });
  });

  it('registers when they match', () => {
    render(<CreateAccountForm />);
    fill('Str0ng!Pass');
    fireEvent.click(screen.getByRole('button', { name: /Register Account/ }));

    expect(screen.queryByText('Passwords do not match')).not.toBeInTheDocument();
    expect(dispatch).toHaveBeenCalledWith({ type: 'register' });
  });
});
