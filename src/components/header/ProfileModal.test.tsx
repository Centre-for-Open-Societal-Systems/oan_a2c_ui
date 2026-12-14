import { changePassword, getUserProfile, updateProfile, type UserProfileResponse } from '@/features/auth/api/authApi';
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

/** Every role whose profile is still its own to edit. */
const EDITABLE_USERS: readonly User[] = [
  {
    kind: 'bank_admin',
    email: EMAIL,
    name: NAME,
    bankId: 'BANK-1',
    bankCode: 'B1',
    bankName: 'Bank One',
    bankStatus: 'Active',
    permissions: [],
  },
  {
    kind: 'bank_agent',
    email: EMAIL,
    name: NAME,
    bankId: 'BANK-1',
    bankCode: 'B1',
    bankName: 'Bank One',
    bankStatus: 'Active',
    permissions: [],
  },
  { kind: 'dev_agent', email: EMAIL, name: NAME, permissions: [] },
  { kind: 'marketplace', email: EMAIL, name: NAME, permissions: [] },
];

function renderModal(user: User) {
  return renderModalWithStore(user).store;
}

function renderModalWithStore(user: User) {
  const store = configureStore({
    reducer: { auth: authReducer },
    preloadedState: { auth: { user, status: 'succeeded' as const, error: null } },
  });

  render(
    <Provider store={store}>
      <ProfileModal isOpen onClose={() => {}} />
    </Provider>
  );
  return { store };
}

/** The modal loads its profile on open; every assertion needs that to have landed. */
const loaded = () => waitFor(() => expect(screen.getByLabelText(/full name/i)).toBeInTheDocument());

describe("ProfileModal — a farmer's details belong to the registry", () => {
  beforeEach(() => {
    vi.mocked(getUserProfile).mockReset().mockResolvedValue(PROFILE);
    vi.mocked(updateProfile).mockReset();
  });

  it('locks every personal field', async () => {
    // Farmer details are sourced from the farmer registry. An edit here would
    // either be overwritten by the next sync or survive it, leaving A2C and the
    // registry disagreeing about who someone is.
    renderModal(FARMER);
    await loaded();

    expect(screen.getByLabelText(/full name/i)).toBeDisabled();
    expect(screen.getByLabelText(/gender/i)).toBeDisabled();
    expect(screen.getByLabelText(/phone number/i)).toBeDisabled();
    expect(screen.getByLabelText(/language/i)).toBeDisabled();
  });

  it('still shows what the registry holds', async () => {
    renderModal(FARMER);
    await loaded();

    expect(screen.getByLabelText(/full name/i)).toHaveValue(NAME);
    expect(screen.getByLabelText(/gender/i)).toHaveValue('Male');
    expect(screen.getByLabelText(/language/i)).toHaveValue('Amharic');
  });

  it('offers no Save button at all', async () => {
    // A disabled one would still assert "there is a change to save here", which
    // is the claim being withdrawn.
    renderModal(FARMER);
    await loaded();

    expect(screen.queryByRole('button', { name: /save change/i })).not.toBeInTheDocument();
  });

  it('offers no photo upload', async () => {
    renderModal(FARMER);
    await loaded();

    expect(screen.queryByRole('button', { name: /upload new photo/i })).not.toBeInTheDocument();
  });

  it('says where the details come from', async () => {
    renderModal(FARMER);
    await loaded();

    expect(screen.getByText(/come from the farmer registry/i)).toBeInTheDocument();
  });

  it("keeps the password editable, which is A2C's own credential", async () => {
    renderModal(FARMER);
    await loaded();

    expect(screen.getByRole('button', { name: /update password/i })).toBeInTheDocument();
  });

  it('renders no required markers on fields nobody can supply', async () => {
    renderModal(FARMER);
    await loaded();

    expect(screen.queryByText('*')).not.toBeInTheDocument();
  });
});

describe('ProfileModal — every other role still edits its own profile', () => {
  beforeEach(() => {
    vi.mocked(getUserProfile).mockReset().mockResolvedValue(PROFILE);
    vi.mocked(updateProfile).mockReset();
  });

  it.each(EDITABLE_USERS.map((user) => [user.kind, user] as const))(
    'leaves the personal fields editable for %s',
    async (_kind, user) => {
      renderModal(user);
      await loaded();

      expect(screen.getByLabelText(/full name/i)).toBeEnabled();
      expect(screen.getByRole('button', { name: /save change/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /upload new photo/i })).toBeInTheDocument();
    }
  );
});

describe('ProfileModal — a saved name reaches the rest of the app (A2C-599)', () => {
  const bankAdmin = EDITABLE_USERS[0] as User;

  beforeEach(() => {
    vi.mocked(getUserProfile).mockReset().mockResolvedValue(PROFILE);
    vi.mocked(updateProfile).mockReset();
    vi.mocked(toast.success).mockReset();
    vi.mocked(toast.error).mockReset();
  });

  it('updates the signed-in name once the save succeeds', async () => {
    const store = renderModal(bankAdmin);
    await loaded();
    vi.mocked(updateProfile).mockResolvedValue({
      ...PROFILE,
      personal_information: { ...PROFILE.personal_information, full_name: 'Abebe Kebede' },
    });

    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Abebe Kebede' } });
    fireEvent.click(screen.getByRole('button', { name: /save change/i }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Profile updated successfully'));
    expect(store.getState().auth.user?.name).toBe('Abebe Kebede');
  });

  it('keeps the old name when the save fails', async () => {
    const store = renderModal(bankAdmin);
    await loaded();
    vi.mocked(updateProfile).mockRejectedValue(new Error('Full name is not valid'));

    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Abebe Kebede' } });
    fireEvent.click(screen.getByRole('button', { name: /save change/i }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Full name is not valid'));
    expect(store.getState().auth.user?.name).toBe(NAME);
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

describe('ProfileModal — fields marked * are required', () => {
  const BANK_AGENT = EDITABLE_USERS[1] as User;
  const save = () => fireEvent.click(screen.getByRole('button', { name: /save change/i }));

  beforeEach(() => {
    vi.mocked(getUserProfile).mockReset().mockResolvedValue(PROFILE);
    vi.mocked(updateProfile).mockReset().mockResolvedValue(PROFILE);
  });

  it('blocks the save and names each empty field, sending no request', async () => {
    vi.mocked(getUserProfile).mockResolvedValue({
      ...PROFILE,
      personal_information: { ...PROFILE.personal_information, full_name: '', gender: '', phone_number: '', language: '' },
    });
    renderModal(BANK_AGENT);
    await loaded();
    // Language falls back to English on load, so it cannot be empty from the UI.
    save();

    expect(await screen.findByText('Full Name is required')).toBeInTheDocument();
    expect(screen.getByText('Gender is required')).toBeInTheDocument();
    expect(screen.getByText('Phone Number is required')).toBeInTheDocument();
    expect(updateProfile).not.toHaveBeenCalled();
  });

  it('ties each error to its field and clears it once the field is filled', async () => {
    vi.mocked(getUserProfile).mockResolvedValue({
      ...PROFILE,
      personal_information: { ...PROFILE.personal_information, full_name: '' },
    });
    renderModal(BANK_AGENT);
    await loaded();
    save();

    const name = screen.getByLabelText(/full name/i);
    expect(name).toHaveAttribute('aria-describedby', 'profile-full-name-error');
    expect(screen.getByText('Full Name is required')).toHaveAttribute('id', 'profile-full-name-error');

    fireEvent.change(name, { target: { value: 'Abebe' } });
    expect(screen.queryByText('Full Name is required')).not.toBeInTheDocument();
  });

  it('keeps an untouched stored legacy phone number valid', async () => {
    vi.mocked(getUserProfile).mockResolvedValue({
      ...PROFILE,
      personal_information: { ...PROFILE.personal_information, phone_number: '+9991234' },
    });
    renderModal(BANK_AGENT);
    await loaded();
    save();

    await waitFor(() => expect(updateProfile).toHaveBeenCalled());
    expect(screen.queryByText('Phone Number is required')).not.toBeInTheDocument();
  });
});

describe('ProfileModal — Full Name accepts only a real name', () => {
  const BANK_AGENT = EDITABLE_USERS[1] as User;
  const save = () => fireEvent.click(screen.getByRole('button', { name: /save change/i }));

  beforeEach(() => {
    vi.mocked(getUserProfile).mockReset().mockResolvedValue(PROFILE);
    vi.mocked(updateProfile).mockReset().mockResolvedValue(PROFILE);
  });

  it('rejects special characters as they are typed and blocks the save', async () => {
    renderModal(BANK_AGENT);
    await loaded();

    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Abebe @#$%' } });
    expect(screen.getByText(/can contain only letters, spaces, hyphens, apostrophes and full stops/i)).toBeInTheDocument();

    save();
    expect(updateProfile).not.toHaveBeenCalled();
  });

  it.each(['Abebe Kebede', 'Meron Tesfaye-Bekele', "O'Brien", 'አበበ ከበደ'])('saves %s', async (name) => {
    renderModal(BANK_AGENT);
    await loaded();

    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: name } });
    save();

    await waitFor(() => expect(updateProfile).toHaveBeenCalledWith(expect.objectContaining({ full_name: name })));
  });
});
