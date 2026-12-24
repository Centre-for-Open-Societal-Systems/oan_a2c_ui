import { teamUserSchema, validateResponse, type TeamUser } from '@/lib/api/api.schemas';
import { fetchApi } from '@/lib/api/fetchApi';
import type { ApiResponse } from '@/types/api';
import { z } from 'zod';
import type {
  InviteTeamMemberPayload,
  TeamMemberDetail,
  UpdateUserPayload,
} from '../types/team.types';

export const teamService = {
  async listUsers(): Promise<ApiResponse<TeamUser[]>> {
    const raw = (await fetchApi('v1/banks/me/team')) as ApiResponse<Record<string, unknown>>;
    return {
      ...raw,
      data: validateResponse(z.array(teamUserSchema), raw.data?.users, 'seller.list_users'),
    };
  },

  async inviteTeamMember(payload: InviteTeamMemberPayload): Promise<ApiResponse<{ message: string }>> {
    return fetchApi('v1/banks/me/team', {
      method: 'POST',
      body: JSON.stringify(payload),
    }) as Promise<ApiResponse<{ message: string }>>;
  },

  async getMember(email: string, memberId: string): Promise<ApiResponse<TeamMemberDetail>> {
    return fetchApi(
      `v1/banks/me/team/${encodeURIComponent(email)}?member_id=${encodeURIComponent(memberId)}`,
    ) as Promise<ApiResponse<TeamMemberDetail>>;
  },

  // Consolidated update endpoint. Send only the fields that should change.
  async updateUser(payload: UpdateUserPayload): Promise<ApiResponse<null>> {
    const { email, ...body } = payload;
    return fetchApi(`v1/banks/me/team/${encodeURIComponent(email)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }) as Promise<ApiResponse<null>>;
  },
};
