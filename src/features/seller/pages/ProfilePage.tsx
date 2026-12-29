'use client';

import { useTranslations } from 'next-intl';
import { usePermission } from '@/features/auth/hooks/usePermission';
import { homeRouteFromPermissions } from '@/features/auth/rbac';
import { selectLoginKey, selectPermissions } from '@/features/auth/store/authSlice';
import { useAppSelector } from '@/store/hooks';
import { ArrowLeft, Building2, UsersRound } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import OrganizationManagementTab from '../components/profile/OrganizationManagementTab';
import TeamManagementTab from '../components/profile/TeamManagementTab';

function ProfilePageInner() {
  const tx = useTranslations('app');
  const searchParams = useSearchParams();
  const router = useRouter();
  const permissions = useAppSelector(selectPermissions);
  const loginKey = useAppSelector(selectLoginKey);
  // The organisation's details are for anyone who can read the bank; managing the team is a write.
  const canViewOrganization = usePermission('bank.view');
  const canManageTeam = usePermission('bank.manage');
  const activeTab = canManageTeam && searchParams.get('tab') === 'team' ? 'team' : 'organization';

  const handleTabChange = (tab: 'organization' | 'team') => {
    router.push(`/profile?tab=${tab}`);
  };

  return (
    // Header and sidebar come from the bank-admin layout — this page used to
    // render its own top nav and no sidebar at all, which made it the one screen
    // in the portal you couldn't navigate away from except by the back link.
    <div className="w-full min-w-0 mx-auto space-y-6 overflow-x-hidden">
      {/* Back Link */}
      <div className='mb-4'>
        <Link
          href={homeRouteFromPermissions(permissions, loginKey) ?? '/'}
          className="inline-flex items-center text-sm font-semibold text-gray-700 hover:text-gray-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          {tx('backToDashboard')}
        </Link>
      </div>

      {/* Header Card & Tabs */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm">
        <div className="flex items-center gap-6 border-b border-gray-200 px-6 pt-4 pb-0 overflow-x-auto scrollbar-hide">
          {canViewOrganization && (
            <button
              onClick={() => handleTabChange('organization')}
              className={`flex items-center gap-2 text-sm transition-colors pb-1 whitespace-nowrap outline-none focus:outline-none focus:ring-0 ${activeTab === 'organization'
                ? 'text-brand-green border-b-2 border-brand-green font-semibold'
                : 'text-gray-500 hover:text-gray-800 font-medium'
                }`}
            >
              <Building2 className="w-4 h-4" />
              <span className='font-semibold'>{tx('organizationProfile')}</span>
            </button>
          )}

          {canManageTeam && (
            <button
              onClick={() => handleTabChange('team')}
              className={`flex items-center gap-2 text-sm transition-colors pb-1 whitespace-nowrap outline-none focus:outline-none focus:ring-0 ${activeTab === 'team'
                ? 'text-brand-green border-b-2 border-brand-green font-semibold'
                : 'text-gray-500 hover:text-gray-800 font-medium'
                }`}
            >
              <UsersRound className="w-4 h-4" />
              <span className='font-semibold'>{tx('teamManagement')}</span>
            </button>
          )}
        </div>

        <div className="px-6 py-5">
          <h1 className="text-xl font-bold text-gray-900">
            {activeTab === 'organization' ? tx('organizationProfileAlt') : tx('teamMembers')}
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {activeTab === 'organization'
              ? tx('yourOrganisationSDetailsComeFromThe')
              : tx('manageYourOrganizationTeamMembersRolesAnd')}
          </p>
        </div>
      </div>

      {/* Tab Component Content */}
      {/* The organisation's details come from the Participant Registry and are changed there. */}
      {activeTab === 'team' ? (
        <TeamManagementTab />
      ) : (
        canViewOrganization && <OrganizationManagementTab readOnly />
      )}
    </div>
  );
}

export default function ProfilePage() {
  const tx = useTranslations('app');
  return (
    <Suspense fallback={<div className="p-8 text-center text-gray-500">{tx('loadingAlt')}</div>}>
      <ProfilePageInner />
    </Suspense>
  );
}
