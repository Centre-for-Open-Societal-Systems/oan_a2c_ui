import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from '@/lib/toast';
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
    fireEvent.change(screen.getByPlaceholderText('e.g. Hanna'), { target: { value: 'Abebe' } });
    fireEvent.change(screen.getByPlaceholderText('e.g. Girma'), { target: { value: 'Kebede' } });
    fireEvent.change(screen.getByPlaceholderText('e.g. Tesfaye'), { target: { value: 'Alemu' } });
    fireEvent.change(screen.getByPlaceholderText('john@coopbank.com'), { target: { value: 'abebe@bank.com' } });
    // A Bank Agent needs a woreda; a Bank Helpdesk does not, which keeps these tests off the area tree.
    fireEvent.click(screen.getByRole('combobox', { name: /^Role/ }));
    fireEvent.mouseDown(screen.getByRole('option', { name: 'Bank Helpdesk' }));
  };

  const choose = (field: RegExp, optionName: string) => {
    // SelectField commits an option on mousedown, not click.
    fireEvent.click(screen.getByRole('combobox', { name: field }));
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
    choose(/^Gender/, 'Female');
    choose(/^Language/, 'Amharic');
    fireEvent.click(screen.getByRole('button', { name: /Send Invite/ }));

    expect(await screen.findByText('Enter a valid phone number.')).toBeInTheDocument();
    expect(inviteTeamMember).not.toHaveBeenCalled();
  });

  it('sends the full phone number, gender and language with the invite', async () => {
    await openForm();
    fireEvent.change(screen.getByPlaceholderText('Enter phone number'), { target: { value: '0911000000' } });
    choose(/^Gender/, 'Female');
    choose(/^Language/, 'Amharic');
    fireEvent.click(screen.getByRole('button', { name: /Send Invite/ }));

    await waitFor(() => expect(inviteTeamMember).toHaveBeenCalledTimes(1));
    expect(inviteTeamMember.mock.calls[0]?.[0]).toMatchObject({
      email: 'abebe@bank.com',
      full_name: 'Abebe',
      phone_number: '+251911000000',
      gender: 'Female',
      language: 'Amharic',
    });
  });

  const fillValid = () => {
    fireEvent.change(screen.getByLabelText(/^Phone Number/), { target: { value: '911000000' } });
    choose(/^Gender/, 'Female');
    choose(/^Language/, 'Amharic');
  };
  const send = () => fireEvent.click(screen.getByRole('button', { name: /Send Invite/ }));

  it('reports a whitespace-only name and a malformed email, and sends nothing', async () => {
    await openForm();
    fillValid();
    fireEvent.change(screen.getByLabelText(/^First Name/), { target: { value: '   ' } });
    fireEvent.change(screen.getByLabelText(/^Email Address/), { target: { value: 'not-an-email' } });
    send();

    expect(await screen.findByText('First name is required')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();
    expect(inviteTeamMember).not.toHaveBeenCalled();
  });

  it('announces the phone error and clears it as soon as the number is edited', async () => {
    await openForm();
    send();

    const phone = screen.getByLabelText(/^Phone Number/);
    expect(screen.getByText('Phone Number is required')).toHaveAttribute('role', 'alert');
    expect(phone).toHaveAccessibleDescription('Phone Number is required');

    fireEvent.change(phone, { target: { value: '9' } });

    expect(screen.queryByText('Phone Number is required')).not.toBeInTheDocument();
    expect(phone).not.toHaveAttribute('aria-invalid');
  });

  it('applies the chosen country code and its digit length', async () => {
    await openForm();
    fireEvent.click(screen.getByRole('button', { name: /^Country code/ }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: /\+1\b/ }));
    fireEvent.change(screen.getByLabelText(/^Phone Number/), { target: { value: '2025550123' } });
    choose(/^Gender/, 'Male');
    choose(/^Language/, 'English');
    send();

    await waitFor(() => expect(inviteTeamMember).toHaveBeenCalledTimes(1));
    expect(inviteTeamMember.mock.calls[0]?.[0]).toMatchObject({ phone_number: '+12025550123' });
  });

  it('shows the field error the API sends back and keeps the dialog open', async () => {
    inviteTeamMember.mockRejectedValue(
      Object.assign(new Error('This phone number is already in use.'), {
        responseData: { details: { phone_number: 'This phone number is already in use.' } },
      }),
    );
    await openForm();
    fillValid();
    send();

    await waitFor(() =>
      expect(screen.getByLabelText(/^Phone Number/)).toHaveAccessibleDescription(
        'This phone number is already in use.',
      ),
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('keeps what was typed when the server fails', async () => {
    inviteTeamMember.mockRejectedValue(new Error('The server ran into a problem. Please try again shortly.'));
    await openForm();
    fillValid();
    send();

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('The server ran into a problem. Please try again shortly.'),
    );
    expect(screen.getByLabelText(/^Phone Number/)).toHaveValue('911000000');
    expect(screen.getByRole('button', { name: /Send Invite/ })).toBeEnabled();
  });

  it('starts empty again after a successful invite', async () => {
    await openForm();
    fillValid();
    send();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    fireEvent.click(await screen.findByRole('button', { name: /Invite Member/ }));

    expect(screen.getByLabelText(/^Phone Number/)).toHaveValue('');
    expect(screen.getByLabelText(/^First Name/)).toHaveValue('');
  });
});
