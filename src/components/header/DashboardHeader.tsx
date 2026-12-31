'use client';
import { useKnownText } from '@/i18n/useKnownText';
import { useTranslations } from 'next-intl';
import { LanguageSelector } from '@/app/(portal-account)/components/LanguageSelector';
import { getUserProfile } from '@/features/auth/api/authApi';
import { performGlobalLogout } from '@/features/auth/logout';
import { selectBankName, selectOfficerName, selectUserImage, setUserImage } from '@/features/auth/store/authSlice';
import { usePermission } from '@/features/auth/hooks/usePermission';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { Bell, Building2, ChevronDown, LogOut, Menu, UserRound, UsersRound } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { fetchNotifications } from '@/features/notifications/store/notificationSlice';
import { NotificationDropdown } from './NotificationDropdown';
import { ProfileModal } from './ProfileModal';
import { toProxiedFileUrl } from '@/lib/utils';

interface DashboardHeaderProps {
  onMenuClick?: () => void;
  /**
   * Secondary line under the name in the profile dropdown. Defaults to the
   * bank name from the store (falling back to "<Fallback> Portal"). Pass a
   * literal string for roles that show something else (e.g. a farmer ID).
   */
  subtitle?: string;
}

export function DashboardHeader({ onMenuClick, subtitle }: DashboardHeaderProps) {
  const known = useKnownText();
  const tf = useTranslations('farmer');
  const dispatch = useAppDispatch();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const officerName = useAppSelector(selectOfficerName);
  const bankName = useAppSelector(selectBankName);
  const userImage = useAppSelector(selectUserImage);
  const unreadCount = useAppSelector((state) => state.notifications.unreadCount);

  // Organization Settings is for anyone who can read the bank; Team Management needs write on it.
  const canManageOrganization = usePermission('bank.manage');
  const canDeleteBank = usePermission('bank.delete');
  const canReadBank = usePermission('bank.view');
  const canReadApps = usePermission('loan_applications.view');
  const canReadLead = usePermission('leads.view');
  const canReadFarmer = usePermission('farmer.portal');

  const fallbackName = canDeleteBank
    ? 'Marketplace'
    : canManageOrganization
      ? 'Bank Admin'
      : canReadBank && canReadApps
        ? 'Bank Agent'
        : canReadBank
          ? 'Bank Helpdesk'
          : canReadLead && canReadApps
            ? 'Development Agent'
            : canReadLead
              ? 'ATI Helpdesk'
              : canReadFarmer
                ? 'Farmer'
                : 'User';
  const config = { fallbackName };

  // Initial fetch of unread count on header mount. userImage is intentionally
  // checked only at mount, not re-run whenever it changes — this fetches the
  // profile image once if it wasn't already loaded, not on every image update.
  useEffect(() => {
    dispatch(fetchNotifications({ read_status: 'all', limit: 20, start: 0 }));
    if (!userImage) {
      getUserProfile()
        .then((data) => {
          if (data?.personal_information?.user_image) {
            dispatch(setUserImage(data.personal_information.user_image));
          }
        })
        .catch(() => { });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch]);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setIsProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    setIsProfileOpen(false);
    // Revoke, reset and redirect all live in one place now — including raising
    // the global blocking overlay, so the dashboard isn't left clickable while
    // the session is being torn down.
    void performGlobalLogout(dispatch);
  };

  // DevAgentLayout, BankAgentLayout, and BankAdminLayout gate this header
  // behind auth resolution, so officerName is always either the real name or
  // genuinely absent by the time this renders for those callers. The farmer
  // layout does not (unaddressed — same class of hydration flash bug as the
  // one this component was fixed for elsewhere), so this component still
  // can't assume auth has resolved on every render path.
  const userName = officerName ?? known(config.fallbackName);
  const institutionName = subtitle ?? bankName ?? known(`${config.fallbackName} Portal`);

  return (
    <>
      <header className="bg-white shadow-md h-16 shrink-0 flex items-center justify-between gap-2 px-3 sm:px-6 md:px-10 sticky top-0 z-40">

        <div className="flex items-center gap-2 sm:gap-4 min-w-0 md:shrink-0">
          {/* Only render the sidebar toggle when a handler is wired up (i.e. a
            sidebar exists). Contexts without a sidebar, e.g. onboarding, hide it. */}
          {onMenuClick && (
            <button type="button" aria-label={tf('toggleMenu')} onClick={onMenuClick} className="text-slate-800 hover:text-white hover:bg-brand-green-dark focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green transition-all duration-300 p-1.5 -ml-1.5 rounded-lg">
              <Menu className="w-6 h-6 stroke-[2.5]" />
            </button>
          )}
          {/* The product name, fixed — the page's own title lives in the card at the top of the content. */}
          <span className="min-w-0 truncate text-base sm:text-[22px] font-bold text-ink-slate tracking-tight">
            {tf('accessToCreditTitle')}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-4 shrink-0 sm:shrink sm:min-w-0">
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
              className="relative p-2 rounded-full hover:bg-gray-100 text-gray-500 transition-all active:scale-95 group"
            >
              <Bell className="w-6 h-6 group-hover:scale-110 group-hover:rotate-12 group-hover:text-ink transition-all duration-300" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white bg-red-500 rounded-full border-2 border-white">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>
            <NotificationDropdown
              isOpen={isNotificationsOpen}
              onClose={() => setIsNotificationsOpen(false)}
            />
          </div>

          <div>
            <LanguageSelector />
          </div>

          <div className="h-6 w-px bg-gray-200 hidden sm:block"></div>

          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setIsProfileOpen(!isProfileOpen)}
              className="flex items-center gap-3 p-0.5 sm:px-3 sm:py-1.5 bg-white border border-gray-200 rounded-full hover:border-gray-300 hover:shadow-sm transition-all cursor-pointer group"
            >
              <div className="relative w-9 h-9 rounded-full bg-brand-green flex items-center justify-center border-2 border-emerald-100 shadow-sm shrink-0 group-hover:scale-105 transition-all duration-300 overflow-hidden">
                {userImage ? (
                  <Image
                    src={toProxiedFileUrl(userImage)!}
                    alt={tf('profile')}
                    fill
                    sizes="36px"
                    className="object-cover"
                  />
                ) : (
                  <span className="text-white text-xs font-bold leading-none select-none">
                    {(() => {
                      const parts = userName.trim().split(/\s+/).filter(Boolean);
                      if (parts.length === 0) return '?';
                      if (parts.length === 1) return (parts[0]?.[0] ?? '?').toUpperCase();
                      return ((parts[0]?.[0] ?? '') + (parts[parts.length - 1]?.[0] ?? '')).toUpperCase();
                    })()}
                  </span>
                )}
              </div>
              <div className="text-left hidden sm:block min-w-0 max-w-[14rem]">
                <p className="text-sm font-bold text-gray-900 leading-tight truncate" title={userName}>{userName}</p>
                <p className="text-xs font-medium text-gray-500 leading-tight mt-0.5 truncate" title={institutionName}>{institutionName}</p>
              </div>
              <ChevronDown className={`hidden sm:block w-4 h-4 text-gray-700 shrink-0 transition-transform duration-300 ${isProfileOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Profile Dropdown Menu */}
            {isProfileOpen && (
              <div className="absolute right-0 top-full mt-2 w-64 bg-white border border-gray-200 rounded-xl shadow-xl py-1 z-50 animate-in fade-in slide-in-from-top-2 duration-200 overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    setIsProfileOpen(false);
                    setIsProfileModalOpen(true);
                  }}
                  className="w-full flex items-center gap-3.5 px-5 py-3 text-sm font-medium text-gray-900 hover:bg-gray-50 transition-colors border-b border-gray-100 text-left whitespace-nowrap"
                >
                  <UserRound className="w-5 h-5 text-brand-green shrink-0" />
                  <span className='font-medium'>{tf('myProfile')}</span>
                </button>

                {canReadBank && (
                  <Link
                    href="/profile?tab=organization"
                    onClick={() => setIsProfileOpen(false)}
                    className="w-full flex items-center gap-3.5 px-5 py-3 text-sm font-medium text-gray-900 hover:bg-gray-50 transition-colors border-b border-gray-100 text-left whitespace-nowrap"
                  >
                    <Building2 className="w-5 h-5 text-brand-green shrink-0" />
                    <span className='font-medium text-base'>{tf('organizationSettings')}</span>
                  </Link>
                )}

                {canManageOrganization && (
                  <Link
                    href="/profile?tab=team"
                    onClick={() => setIsProfileOpen(false)}
                    className="w-full flex items-center gap-3.5 px-5 py-3 text-sm font-medium text-gray-900 hover:bg-gray-50 transition-colors border-b border-gray-100 text-left whitespace-nowrap"
                  >
                    <UsersRound className="w-5 h-5 text-brand-green shrink-0" />
                    <span className='font-medium  text-base'>{tf('teamManagement')}</span>
                  </Link>
                )}

                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3.5 px-5 py-3 text-sm font-bold text-danger hover:bg-red-50/60 transition-colors text-left whitespace-nowrap"
                >
                  <LogOut className="w-5 h-5 text-danger shrink-0" />
                  <span className='font-medium'>{tf('logout')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>
      <ProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        role={config.fallbackName}
      />
    </>
  );
}
