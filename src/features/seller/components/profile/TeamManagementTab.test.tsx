import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TeamManagementTab from './TeamManagementTab';

const { listUsers, inviteTeamMember, bankStatus } = vi.hoisted(() => ({
  listUsers: vi.fn(),
  inviteTeamMember: vi.fn(),
  bankStatus: { current: 'Active' as string | null },
}));

vi.mock('@/features/seller/api/team.service', () => ({
  teamService: { listUsers, inviteTeamMember, updateUser: vi.fn() },
}));
vi.mock('@/store/hooks', () => ({
  useAppSelector: () => bankStatus.current,
}));
vi.mock('@/lib/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const renderTab = async () => {
  render(<TeamManagementTab />);
  return screen.findByRole('button', { name: /Invite Member/ });
};

describe('TeamManagementTab invite button (A2C-574)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listUsers.mockResolvedValue({ data: [] });
  });

  it('disables Invite Member and explains why while the bank is In Review', async () => {
    bankStatus.current = 'In Review';
    const button = await renderTab();

    expect(button).toBeDisabled();
    expect(screen.getByText('Complete KYC and wait for approval to invite team members.')).toBeInTheDocument();
    expect(button).toHaveAccessibleDescription('Complete KYC and wait for approval to invite team members.');
  });

  it('disables Invite Member for a Suspended bank', async () => {
    bankStatus.current = 'Suspended';
    expect(await renderTab()).toBeDisabled();
  });

  it('keeps Invite Member enabled for an Active bank, with no notice', async () => {
    bankStatus.current = 'Active';
    const button = await renderTab();

    expect(button).toBeEnabled();
    expect(screen.queryByText(/Complete KYC/)).not.toBeInTheDocument();
  });

  it('leaves the button enabled when the status is not known yet, so the backend decides', async () => {
    bankStatus.current = null;
    expect(await renderTab()).toBeEnabled();
  });
});

describe('TeamManagementTab invite form fields (A2C-565)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    bankStatus.current = 'Active';
    listUsers.mockResolvedValue({ data: [] });
    inviteTeamMember.mockResolvedValue({ data: { message: 'Invited' } });
  });

  const openForm = async () => {
    fireEvent.click(await renderTab());
    fireEvent.change(screen.getByPlaceholderText('e.g. John Doe'), { target: { value: 'Abebe Kebede' } });
    fireEvent.change(screen.getByPlaceholderText('john@coopbank.com'), { target: { value: 'abebe@bank.com' } });
  };

  const choose = (id: string, optionName: string) => {
    // SelectField commits an option on mousedown, not click.
    fireEvent.click(document.getElementById(id) as HTMLElement);
    fireEvent.mouseDown(screen.getByRole('option', { name: optionName }));
  };

  it('asks for Phone Number, Gender and Language, each marked mandatory', async () => {
    await openForm();

    for (const label of ['Phone Number', 'Gender', 'Language']) {
      expect(screen.getByText(label, { selector: 'label' }).textContent).toContain('*');
    }
  });

  it('names each missing field and sends nothing', async () => {
    await openForm();
    fireEvent.click(screen.getByRole('button', { name: /Send Invite/ }));

    expect(await screen.findByText('Phone Number is required')).toBeInTheDocument();
    expect(screen.getByText('Gender is required')).toBeInTheDocument();
    expect(screen.getByText('Language is required')).toBeInTheDocument();
    expect(inviteTeamMember).not.toHaveBeenCalled();
  });

  it('rejects an incomplete phone number', async () => {
    await openForm();
    fireEvent.change(screen.getByPlaceholderText('Enter phone number'), { target: { value: '91100' } });
    choose('invite-gender', 'Female');
    choose('invite-language', 'Amharic');
    fireEvent.click(screen.getByRole('button', { name: /Send Invite/ }));

    expect(await screen.findByText('Enter a valid phone number.')).toBeInTheDocument();
    expect(inviteTeamMember).not.toHaveBeenCalled();
  });

  it('sends the full phone number, gender and language with the invite', async () => {
    await openForm();
    fireEvent.change(screen.getByPlaceholderText('Enter phone number'), { target: { value: '0911000000' } });
    choose('invite-gender', 'Female');
    choose('invite-language', 'Amharic');
    fireEvent.click(screen.getByRole('button', { name: /Send Invite/ }));

    await waitFor(() => expect(inviteTeamMember).toHaveBeenCalledTimes(1));
    expect(inviteTeamMember.mock.calls[0]?.[0]).toMatchObject({
      email: 'abebe@bank.com',
      full_name: 'Abebe Kebede',
      phone_number: '+251911000000',
      gender: 'Female',
      language: 'Amharic',
    });
  });
});
