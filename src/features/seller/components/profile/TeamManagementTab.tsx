'use client';
import { useTranslations } from 'next-intl';
import { useKnownText } from '@/i18n/useKnownText';
import { teamService } from '@/features/seller/api/team.service';
// eslint-disable-next-line boundaries/dependencies -- same existing cross-feature read as KycComplianceContent
import { selectBankStatus } from '@/features/auth/store/authSlice';
import type { TeamUser } from '@/lib/api/api.schemas';
import { toast } from '@/lib/toast';
import { EditMemberModal } from '@/features/seller/components/profile/EditMemberModal';
import { InviteMemberModal } from '@/features/seller/components/profile/InviteMemberModal';
import { useAppSelector } from '@/store/hooks';
import { CheckCircle2, Pencil, Search, Trash2, UserPlus, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

// Backend returns a space-separated timestamp (e.g. "2026-07-31 16:07:09.337795").
// Normalise to ISO so Date parses it reliably across browsers, then show a
// compact local date/time. Falls back to "Never" when absent/unparseable.
function formatLastActive(value?: string | null): string {
  if (!value) return 'Never';
  const parsed = new Date(value.replace(' ', 'T'));
  if (Number.isNaN(parsed.getTime())) return 'Never';
  return parsed.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function TeamManagementTab() {
  const known = useKnownText();
  const tx = useTranslations('app');
  const bankStatus = useAppSelector(selectBankStatus);
  // The backend refuses an invite from any bank that is not Active, so the button
  // is disabled for a known non-Active status (A2C-574). An unknown status (null)
  // leaves it enabled and lets the backend decide.
  const canInvite = bankStatus === null || bankStatus === 'Active';
  const [users, setUsers] = useState<TeamUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);

  const [editing, setEditing] = useState<TeamUser | null>(null);

  // Only the first load shows the placeholder (`loading` starts true); a refresh keeps the
  // table and any open dialog in place.
  const fetchUsers = useCallback(async () => {
    try {
      const res = await teamService.listUsers();
      setUsers(res.data);
    } catch {
      toast.error(known('Failed to load team members'));
    } finally {
      setLoading(false);
    }
  }, [known]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchUsers();
  }, [fetchUsers]);

  const toggleUserStatus = async ({ email, name, enabled, registry_managed }: TeamUser) => {
    const currentEnabled = !!enabled;
    try {
      await teamService.updateUser({
        email,
        enabled: !currentEnabled,
        ...(registry_managed && name ? { member_id: name } : {}),
      });
      toast.success(known(!currentEnabled ? 'Team member activated successfully' : 'Team member deactivated successfully'));
      fetchUsers();
    } catch (err) {
      toast.error(known((err instanceof Error && err.message) || 'Failed to update team member status'));
    }
  };

  const closeInviteModal = useCallback(() => setIsInviteModalOpen(false), []);
  const closeEditModal = useCallback(() => setEditing(null), []);

  if (loading) return <div className="py-12 text-center text-gray-500 font-medium">{tx('loadingTeamMembers')}</div>;

  return (
    <>
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm animate-in fade-in slide-in-from-bottom-2 duration-300 overflow-hidden w-full min-w-0">
        <div className="p-6 border-b border-gray-200 min-w-0">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div className="min-w-0">
              <h3 className="text-lg font-bold text-gray-900 truncate">{tx('teamMembers')}</h3>
              <p className="text-sm text-gray-500 truncate">{tx('manageYourTeamSAccessAndRoles')}</p>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-3 w-full lg:w-auto">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder={tx('searchMembers')}
                  className="w-full pl-9 pr-4 py-2 text-sm bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500 transition-colors"
                />
              </div>
              <button
                onClick={() => setIsInviteModalOpen(true)}
                disabled={!canInvite}
                aria-describedby={canInvite ? undefined : 'invite-blocked-hint'}
                className="bg-[#16A34A] hover:bg-[#15803d] text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors flex items-center justify-center gap-2 w-full sm:w-auto shrink-0 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[#16A34A]"
              >
                <UserPlus className="w-4 h-4" />
                <span className='font-semibold'>{tx('inviteMember')}</span>
              </button>
            </div>
          </div>
          {!canInvite ? (
            <p id="invite-blocked-hint" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              {tx('completeKycAndWaitForApprovalTo')}
            </p>
          ) : null}
        </div>
        <div className="overflow-x-auto scrollbar-hide">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-gray-50 text-gray-600 font-medium border-b border-gray-200">
              <tr>
                <th className="px-6 py-4">{tx('name')}</th>
                <th className="px-6 py-4">{tx('role')}</th>
                <th className="px-6 py-4">{tx('status')}</th>
                <th className="px-6 py-4">{tx('lastActive')}</th>
                <th className="px-6 py-4 text-right">{tx('actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {users.map((user) => (
                <tr key={user.name || user.email} className="hover:bg-gray-50/50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-green-100 text-green-700 font-bold flex items-center justify-center shrink-0">
                        {user.first_name?.[0]?.toUpperCase() || user.email[0]?.toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="max-w-[240px] truncate font-bold text-gray-900" title={user.first_name || user.name}>{user.first_name || user.name}</p>
                        <p className="max-w-[240px] truncate text-xs text-gray-500" title={[user.email, user.staff_id].filter(Boolean).join(' · ')}>
                          {[user.email, user.staff_id].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-block max-w-[160px] truncate align-middle px-2.5 py-1 text-xs font-medium bg-blue-50 text-blue-700 rounded-full border border-blue-100" title={user.role || tx('agent')}>
                      {user.role || tx('agent')}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-1.5">
                      {user.enabled ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-green-500" />
                          <span className="text-green-700 font-medium">{tx('active')}</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4 text-gray-400" />
                          <span className="text-gray-500 font-medium">{tx('inactive')}</span>
                        </>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-gray-500">
                    {formatLastActive(user.last_active)}
                  </td>
                  <td className="px-6 py-4 text-right">
                    {/* A Bank Admin's record is changed in the registry only. */}
                    {user.role !== 'BANK_ADMIN' && user.role !== 'A2C Bank Admin' && (
                      <div className="inline-flex items-center gap-1">
                        {user.registry_managed && user.name && (
                          <button
                            onClick={() => setEditing(user)}
                            className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
                            title={tx('viewOrEditTeamMember')}
                          >
                            <Pencil className="w-4 h-4" />
                            <span className="sr-only">{tx('editName', { name: String(user.first_name || user.email) })}</span>
                          </button>
                        )}
                        <button
                          onClick={() => toggleUserStatus(user)}
                          className={`p-1.5 rounded-lg transition-colors ${user.enabled ? 'text-red-500 hover:bg-red-50' : 'text-green-600 hover:bg-green-50'}`}
                          title={user.enabled ? tx('deactivateTeamMember') : tx('activateTeamMember')}
                        >
                          {user.enabled ? <Trash2 className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                          <span className="sr-only">
                            {user.enabled ? tx('deactivate') : tx('activate')} {user.first_name || user.email}
                          </span>
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                    {tx('noTeamMembersFoundInviteSomeoneTo')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editing?.name && (
        <EditMemberModal
          email={editing.email}
          memberId={editing.name}
          onClose={closeEditModal}
          onSaved={fetchUsers}
        />
      )}

      {isInviteModalOpen && (
        <InviteMemberModal onClose={closeInviteModal} onInvited={fetchUsers} />
      )}
    </>
  );
}
