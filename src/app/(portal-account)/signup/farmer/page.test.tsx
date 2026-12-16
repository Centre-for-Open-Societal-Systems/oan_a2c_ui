import { ApiError } from '@/lib/api/fetchApi';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FarmerSignupPage from './page';

const { fetchApi } = vi.hoisted(() => ({ fetchApi: vi.fn() }));

vi.mock('@/lib/api/fetchApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/fetchApi')>()),
  fetchApi,
}));
vi.mock('@/hooks/usePhoneCountries', () => ({ usePhoneCountries: () => [] }));
vi.mock('@/app/(portal-account)/components/PortalShell', () => ({
  PortalShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const PASSWORD = 'Str0ng!Pass';
const nameInput = () => screen.getByPlaceholderText('Full Name');
const emailInput = () => screen.getByPlaceholderText('you@example.com');

function fill(name = 'Abebe Kebede', email = 'abebe@farm.com') {
  fireEvent.change(nameInput(), { target: { value: name } });
  fireEvent.change(emailInput(), { target: { value: email } });
  fireEvent.change(screen.getByPlaceholderText(/phone/i), { target: { value: '911000000' } });
  for (const field of screen.getAllByPlaceholderText('••••••••')) {
    fireEvent.change(field, { target: { value: PASSWORD } });
  }
  fireEvent.click(screen.getByRole('button', { name: /sign up|create account|register/i }));
}

beforeEach(() => fetchApi.mockResolvedValue({ data: {} }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Farmer sign-up name and email length (A2C-595)', () => {
  it('stops the inputs at 100 characters for the name and 140 for the email', () => {
    render(<FarmerSignupPage />);

    expect(nameInput()).toHaveAttribute('maxlength', '100');
    expect(emailInput()).toHaveAttribute('maxlength', '140');
  });

  it('refuses a 1-character name beside the field and does not call the API', () => {
    render(<FarmerSignupPage />);
    fill('A');

    expect(nameInput()).toHaveAccessibleDescription('Full Name must be at least 2 characters');
    expect(fetchApi).not.toHaveBeenCalledWith('v1/auth/register', expect.anything());
  });

  it('shows the server field error for the name beside it', async () => {
    fetchApi.mockImplementation((path: string) =>
      path === 'v1/auth/register'
        ? Promise.reject(new ApiError('Validation failed', { details: { full_name: 'Full Name must be at most 100 characters' } }, 400))
        : Promise.resolve({ data: {} })
    );
    render(<FarmerSignupPage />);
    fill();

    await waitFor(() =>
      expect(nameInput()).toHaveAccessibleDescription('Full Name must be at most 100 characters')
    );
  });

  const failWith = (details: Record<string, string>) =>
    fetchApi.mockImplementation((path: string) =>
      path === 'v1/auth/register'
        ? Promise.reject(new ApiError('Validation failed', { details }, 400))
        : Promise.resolve({ data: {} })
    );

  it('refuses an email over 140 characters without calling the API', () => {
    render(<FarmerSignupPage />);
    fill('Abebe Kebede', `${'a'.repeat(132)}@farm.com`);

    expect(emailInput()).toHaveAccessibleDescription('Email must not exceed 140 characters.');
    expect(fetchApi).not.toHaveBeenCalledWith('v1/auth/register', expect.anything());
  });

  it('registers with a 100-character name and a 140-character email', async () => {
    render(<FarmerSignupPage />);
    fill('A'.repeat(100), `${'a'.repeat(131)}@farm.com`);

    await waitFor(() => expect(fetchApi).toHaveBeenCalledWith('v1/auth/register', expect.anything()));
  });

  it('shows the server email error beside it, keeps the other errors, and clears it on edit', async () => {
    failWith({ email: 'Email must not exceed 140 characters.', phone_number: 'Phone already used.' });
    render(<FarmerSignupPage />);
    fill();

    await waitFor(() =>
      expect(emailInput()).toHaveAccessibleDescription('Email must not exceed 140 characters.')
    );
    expect(screen.getByText('Phone already used.')).toBeInTheDocument();

    fireEvent.change(emailInput(), { target: { value: 'new@farm.com' } });
    expect(screen.queryByText('Email must not exceed 140 characters.')).not.toBeInTheDocument();
  });
});
