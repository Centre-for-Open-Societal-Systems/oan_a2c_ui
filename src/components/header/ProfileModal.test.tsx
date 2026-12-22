import { changePassword, getUserProfile, type UserProfileResponse } from '@/features/auth/api/authApi';
import { authReducer } from '@/features/auth/store/authSlice';
import type { User } from '@/features/auth/types/auth.types';
import { toast } from '@/lib/toast';
import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfileModal } from './ProfileModal';

vi.mock('@/features/auth/api/authApi', () => ({
  getUserProfile: vi.fn(),
  updateProfile: vi.fn(),
  changePassword: vi.fn(),
}));

vi.mock('@/features/seller/api/onboarding.service', () => ({
  onboardingService: { uploadImage: vi.fn() },
}));

vi.mock('@/lib/toast', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

const EMAIL = 'abebe@oan.test';
const NAME = 'Abebe Bekele';

const PROFILE: UserProfileResponse = {
  personal_information: {
    user_image: null,
    full_name: NAME,
    email_address: EMAIL,
    gender: 'Male',
    phone_number: '+251911000000',
    language: 'Amharic',
  },
  account_information: {
    user_role: 'Farmer',
    organization: 'OpenAgriNet',
    employee_id: 'N/A',
    member_since: '2026-01-01',
  },
};

const FARMER: User = { kind: 'farmer', email: EMAIL, name: NAME, permissions: [] };

const BANK_ADMIN: User = {
  kind: 'bank_admin',
  email: EMAIL,
  name: NAME,
  bankId: 'BANK-1',
  bankCode: 'B1',
  bankName: 'Bank One',
  bankStatus: 'Active',
  permissions: [],
};
const BANK_AGENT: User = {
  kind: 'bank_agent',
  email: EMAIL,
  name: NAME,
  bankId: 'BANK-1',
  bankCode: 'B1',
  bankName: 'Bank One',
  bankStatus: 'Active',
  permissions: [],
};
const DEV_AGENT: User = { kind: 'dev_agent', email: EMAIL, name: NAME, permissions: [] };
const MARKETPLACE: User = { kind: 'marketplace', email: EMAIL, name: NAME, permissions: [] };

/** Every role other than the farmer. */
const STAFF_USERS: readonly User[] = [BANK_ADMIN, BANK_AGENT, DEV_AGENT, MARKETPLACE];
const ALL_USERS: readonly User[] = [FARMER, ...STAFF_USERS];

function renderModal(user: User) {
  const store = configureStore({
    reducer: { auth: authReducer },
    preloadedState: { auth: { user, status: 'succeeded' as const, error: null } },
  });

  render(
    <Provider store={store}>
      <ProfileModal isOpen onClose={() => {}} />
    </Provider>
  );
}

/** The modal loads its profile on open; every assertion needs that to have landed. */
const loaded = () => waitFor(() => expect(screen.getByLabelText(/full name/i)).toBeInTheDocument());

describe('ProfileModal — My Profile is read-only for every role (A2C-598)', () => {
  beforeEach(() => {
    vi.mocked(getUserProfile).mockReset().mockResolvedValue(PROFILE);
  });

  it.each(ALL_USERS.map((user) => [user.kind, user] as const))('locks every personal field for %s', async (_kind, user) => {
    // The API refuses a profile edit from every role (403 PROFILE_NOT_EDITABLE), so
    // nothing here may look like something that can be changed.
    renderModal(user);
    await loaded();

    // Full Name wraps long values instead of clipping them, so it's a
    // read-only div (labelled text, not a widget) rather than a disabled <input>.
    expect(screen.getByLabelText(/full name/i).tagName).toBe('DIV');
    expect(screen.getByLabelText(/phone number/i)).toBeDisabled();
    expect(screen.getByLabelText(/language/i)).toBeDisabled();
  });

  it.each(ALL_USERS.map((user) => [user.kind, user] as const))('offers no Save button and no photo upload for %s', async (_kind, user) => {
    renderModal(user);
    await loaded();

    expect(screen.queryByRole('button', { name: /save change/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /upload new photo/i })).not.toBeInTheDocument();
  });

  it.each(ALL_USERS.map((user) => [user.kind, user] as const))('renders no required markers for %s', async (_kind, user) => {
    renderModal(user);
    await loaded();

    expect(screen.queryByText('*')).not.toBeInTheDocument();
  });

  it('still shows what the account holds', async () => {
    renderModal(BANK_AGENT);
    await loaded();

    expect(screen.getByLabelText(/full name/i)).toHaveTextContent(NAME);
    expect(screen.getByLabelText(/gender/i)).toHaveValue('Male');
    expect(screen.getByLabelText(/language/i)).toHaveValue('Amharic');
  });

  it('shows a long, unbroken name and organization in full instead of clipping them', async () => {
    const longName = 'Abebe' + 'a'.repeat(120);
    const longOrg = 'Addis' + 'b'.repeat(120);
    vi.mocked(getUserProfile).mockReset().mockResolvedValue({
      ...PROFILE,
      personal_information: { ...PROFILE.personal_information, full_name: longName },
      account_information: { ...PROFILE.account_information, organization: longOrg },
    });
    renderModal(BANK_AGENT);
    await loaded();

    const fullNameField = screen.getByLabelText(/full name/i);
    const organizationField = screen.getByLabelText(/organization/i);
    expect(fullNameField).toHaveTextContent(longName);
    expect(organizationField).toHaveTextContent(longOrg);
    // Wraps rather than relying on an ellipsis + hover-only title, so the
    // unbroken string above can't balloon the layout the way it used to.
    expect(fullNameField.className).toMatch(/break-words/);
    expect(organizationField.className).toMatch(/break-words/);
  });

  it('says where a farmer\'s details come from', async () => {
    renderModal(FARMER);
    await loaded();

    expect(screen.getByText(/come from the farmer registry/i)).toBeInTheDocument();
  });

  it('says staff details come from the account', async () => {
    renderModal(BANK_AGENT);
    await loaded();

    expect(screen.getByText(/come from your account and cannot be changed here/i)).toBeInTheDocument();
  });
});

describe('ProfileModal — Bank Admin (A2C-598)', () => {
  beforeEach(() => {
    vi.mocked(getUserProfile).mockReset().mockResolvedValue(PROFILE);
  });

  it('shows no Gender field', async () => {
    renderModal(BANK_ADMIN);
    await loaded();

    expect(screen.queryByLabelText(/gender/i)).not.toBeInTheDocument();
  });

  it('shows no Security section and no Update Password', async () => {
    renderModal(BANK_ADMIN);
    await loaded();

    expect(screen.queryByRole('button', { name: /update password/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Security')).not.toBeInTheDocument();
  });

  it.each([
    ['Bank Agent', BANK_AGENT],
    ['Farmer', FARMER],
    ['Development Agent', DEV_AGENT],
  ])('still shows Gender and Update Password to a %s', async (_name, user) => {
    renderModal(user);
    await loaded();

    expect(screen.getByLabelText(/gender/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /update password/i })).toBeInTheDocument();
  });
});

describe('ProfileModal — Email ID (A2C-598)', () => {
  beforeEach(() => {
    vi.mocked(getUserProfile).mockReset();
  });

  it('shows the registered email address, labelled Email ID', async () => {
    vi.mocked(getUserProfile).mockResolvedValue(PROFILE);
    renderModal(BANK_ADMIN);
    await loaded();

    expect(screen.getByLabelText('Email ID')).toHaveTextContent(EMAIL);
    expect(screen.queryByText('Employee Email Address')).not.toBeInTheDocument();
  });

  it('shows a dash when the account has no email address', async () => {
    vi.mocked(getUserProfile).mockResolvedValue({
      ...PROFILE,
      personal_information: { ...PROFILE.personal_information, email_address: null },
    });
    renderModal(BANK_ADMIN);
    await loaded();

    expect(screen.getByLabelText('Email ID')).toHaveTextContent('—');
  });
});

describe('ProfileModal — password update', () => {
  beforeEach(() => {
    vi.mocked(getUserProfile).mockReset().mockResolvedValue(PROFILE);
    vi.mocked(changePassword).mockReset();
    vi.mocked(toast.error).mockReset();
  });

  it('rejects reusing the current password without calling the API', async () => {
    renderModal(FARMER);
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: /update password/i }));

    fireEvent.change(screen.getByPlaceholderText('••••••••••••'), {
      target: { value: 'CurrentPassword1!' },
    });
    fireEvent.change(screen.getByPlaceholderText('New password'), {
      target: { value: 'CurrentPassword1!' },
    });
    fireEvent.change(screen.getByPlaceholderText('Confirm password'), {
      target: { value: 'CurrentPassword1!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save password/i }));

    expect(toast.error).toHaveBeenCalledWith('New password must be different from the current password');
    expect(changePassword).not.toHaveBeenCalled();
  });
});
