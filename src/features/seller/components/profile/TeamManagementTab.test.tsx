import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TeamManagementTab from './TeamManagementTab';

const { listUsers, bankStatus } = vi.hoisted(() => ({
  listUsers: vi.fn(),
  bankStatus: { current: 'Active' as string | null },
}));

vi.mock('@/features/seller/api/team.service', () => ({
  teamService: { listUsers, inviteTeamMember: vi.fn(), updateUser: vi.fn() },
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
