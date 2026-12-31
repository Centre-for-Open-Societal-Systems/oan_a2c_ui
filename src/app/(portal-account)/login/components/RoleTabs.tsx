'use client';

import { Landmark, UserCog } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';

/**
 * The Bank Admin / Bank Agent switch above the bank sign-in form.
 *
 * Both tabs were written out longhand, which is why the second one drifted: the
 * corner rounding, the offset and the highlight are position-dependent, and
 * every one of those was a separate literal to keep in step by hand. They are
 * per-tab data now, so the markup is written once.
 */
interface RoleTab {
  href: string;
  icon: LucideIcon;
  iconWrapper: string;
  iconColor: string;
  titleKey: 'adminTitle' | 'agentTitle';
  /** Split across two lines on desktop, one on mobile. */
  descriptionKey: 'adminDescription' | 'agentDescription';
  /** Corner rounding and overlap, which depend on where the tab sits. */
  shape: string;
  /** The highlight sits behind the tab, so it needs the same corners. */
  highlightShape: string;
}

const TABS: readonly RoleTab[] = [
  {
    href: '/login/bank-admin',
    icon: Landmark,
    iconWrapper: 'bg-blue-50',
    iconColor: 'text-icon-blue',
    titleKey: 'adminTitle',
    descriptionKey: 'adminDescription',
    shape: 'rounded-t-xl rounded-b-none sm:rounded-none sm:rounded-l-xl',
    highlightShape: 'rounded-t-xl sm:rounded-none sm:rounded-l-xl',
  },
  {
    href: '/login/bank-agent',
    icon: UserCog,
    iconWrapper: 'bg-green-50',
    iconColor: 'text-brand-green-dark',
    titleKey: 'agentTitle',
    descriptionKey: 'agentDescription',
    shape: 'rounded-b-xl rounded-t-none sm:rounded-none sm:rounded-r-xl -mt-[2px] sm:-mt-0 sm:-ml-[2px]',
    highlightShape: 'rounded-b-xl sm:rounded-none sm:rounded-r-xl',
  },
];

export function RoleTabs() {
  const pathname = usePathname();
  const t = useTranslations('tabs');

  return (
    <div className="flex w-full max-w-lg mx-auto mb-8 flex-col sm:flex-row relative">
      {TABS.map((tab) => {
        const isActive = pathname.startsWith(tab.href);
        const Icon = tab.icon;

        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={isActive ? 'page' : undefined}
            className={`relative flex items-start gap-2.5 w-full sm:w-1/2 p-3 transition-colors border-2 ${tab.shape} ${
              isActive ? 'z-10 border-transparent' : 'border-gray-200 bg-white hover:bg-gray-50'
            }`}
          >
            {isActive && (
              <motion.div
                layoutId="active-role-tab"
                className={`absolute inset-0 z-0 bg-legacy-f4fdf7 border-2 border-brand-green ${tab.highlightShape}`}
                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              />
            )}
            <div className={`relative z-10 w-10 h-10 rounded-full ${tab.iconWrapper} flex items-center justify-center shrink-0`}>
              <Icon className={`w-5 h-5 ${tab.iconColor}`} aria-hidden="true" />
            </div>
            <div className="relative z-10 flex flex-col">
              <span className="text-[14px] sm:text-[15px] font-bold text-gray-900 leading-tight mb-1">
                {t(tab.titleKey)}
              </span>
              <span className="text-[12px] sm:text-[12.5px] text-gray-500 leading-snug font-medium tracking-tight">
                {t.rich(tab.descriptionKey, { br: () => <br className="hidden sm:block" /> })}
              </span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
