import { fetchApi } from '@/lib/api/fetchApi';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { teamService } from './team.service';

vi.mock('@/lib/api/fetchApi', () => ({
  fetchApi: vi.fn(),
}));

describe('teamService.inviteTeamMember', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('posts the invite to the renamed endpoint', async () => {
    vi.mocked(fetchApi).mockResolvedValue({
      status: 'success',
      data: { message: 'Team member invited successfully.' },
    });

    const payload = {
      email: 'agent@bank.com',
      full_name: 'New Agent',
      role: 'A2C Bank Agent',
      middle_name: 'Girma',
      last_name: 'Tesfaye',
      phone_number: '+251911000000',
      gender: 'Female',
      language: 'English',
    } as const;

    await teamService.inviteTeamMember(payload);

    expect(fetchApi).toHaveBeenCalledWith('v1/banks/me/team', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  });

  it('propagates the failure to the caller', async () => {
    vi.mocked(fetchApi).mockRejectedValue(new Error('Invalid role.'));

    await expect(
      teamService.inviteTeamMember({
        email: 'agent@bank.com',
        full_name: 'New Agent',
        role: 'A2C Bank Agent',
        middle_name: 'Girma',
        last_name: 'Tesfaye',
        phone_number: '+251911000000',
        gender: 'Female',
        language: 'English',
      })
    ).rejects.toThrow('Invalid role.');
  });
});
