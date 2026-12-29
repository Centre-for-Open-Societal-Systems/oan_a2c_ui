import { useKnownText } from '@/i18n/useKnownText';
import { useTranslations } from 'next-intl';
import { LucideIcon } from 'lucide-react';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMemo } from 'react';
import { resolveActiveNavItem } from '@/lib/navUtils';

export interface NavItem {
  path: string;
  activePaths?: string[];
  label: string;
  icon: LucideIcon;
  /**
   * Count pill on the right of the item (e.g. products awaiting approval).
   * Hidden while the rail is collapsed, since there is no room for it there.
   * Omit — or pass 0 — for no pill.
   */
  badge?: number | undefined;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export interface SidebarProps {
  isCollapsed: boolean;
  isMobileOpen?: boolean;
  sections?: NavSection[];
}

function Sidebar({ isCollapsed, isMobileOpen = false, sections = [] }: SidebarProps) {
  const known = useKnownText();
  const tf = useTranslations('farmer');
  const ts = useTranslations('shell');
  const pathname = usePathname();

  // Find the single most-specifically matched nav item for the current path.
  // Longer prefix wins, so /leads/lead beats /leads when visiting /leads/lead.
  const activeItem = useMemo(() => {
    return resolveActiveNavItem(sections, pathname);
  }, [sections, pathname]);

  return (
    <aside
      className={[
        // ── Layout & colour ──────────────────────────────────────────────
        // Through the theme tokens, not the literal hexes they hold. This is the
        // shell every role's portal renders — bank agent, dev agent and farmer —
        // so a colour pasted in here is a colour that can no longer be changed in
        // one place, and it was pasted in as part of a farmer-only redesign.
        'flex flex-col text-white h-auto',
        'bg-brand-green',

        // ── Mobile (<900px): fixed off-canvas drawer ─────────────────────
        // top-0 + bottom-0 stretches to the true full screen height without
        // any explicit height value (avoids 100vh/100dvh browser quirks).
        'fixed top-0 bottom-0 left-0 z-sticky w-[calc(100vw-1rem)] max-w-[20rem] overflow-x-hidden overflow-y-auto',
        'transition-all duration-[280ms] ease-[cubic-bezier(0.4,0,0.2,1)]',
        isMobileOpen
          ? 'translate-x-0 shadow-[8px_0_40px_rgba(0,0,0,0.3)]'
          : '-translate-x-full shadow-none',

        // ── Desktop (≥900px): sticky sidebar, always full viewport height ─
        // sticky top-0 + h-screen: sidebar sticks to the top and fills the
        // full viewport height even when the main content is very long.
        'min-[900px]:sticky min-[900px]:top-0 min-[900px]:bottom-auto',
        'min-[900px]:h-screen min-[900px]:translate-x-0 min-[900px]:overflow-y-auto',
        isCollapsed
          ? 'min-[900px]:w-[var(--dashboard-sidebar-width-collapsed)]'
          : 'min-[900px]:w-[var(--dashboard-sidebar-width)]',
      ].join(' ')}
    >
      {/* ── Logo ─────────────────────────────────────────────────────────
          White like the header and the same height (h-16), holds the portal logo. */}
      <div
        data-slot="sidebar-logo"
        className={[
          'flex shrink-0 items-center justify-center h-16 bg-white border-b border-line',
          'px-4',
          isCollapsed ? 'min-[900px]:justify-center min-[900px]:px-0' : '',
        ].join(' ')}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- a small same-origin logo; next/image adds nothing here */}
        <img
          src={isCollapsed ? "/brand/logo-mark.png" : "/brand/logo-full.png"}
          alt={ts('logoAlt')}
          className="h-9 w-auto max-w-full object-contain"
        />
      </div>

      {/* ── Navigation ───────────────────────────────────────────────────── */}
      <nav
        className={[
          'flex flex-1 flex-col gap-4 py-3',
          isCollapsed ? 'px-[0.35rem]' : 'px-[0.65rem]'
        ].join(' ')}
        aria-label={tf('dashboardNavigation')}
      >
        {sections.map((section) => (
          <section key={section.title} className="flex flex-col gap-[0.45rem]">

            {/* Section heading — screen readers only; the sidebar shows just the menu items. */}
            <h2 className="sr-only">
              {known(section.title)}
            </h2>

            {/* Nav items */}
            <div className="flex flex-col gap-[0.15rem]">
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeItem === item;

                return (
                  <Link
                    key={item.path}
                    href={item.path}
                    aria-label={known(item.label)}
                    aria-current={isActive ? 'page' : undefined}
                    title={isCollapsed ? known(item.label) : undefined}
                    className={[
                      'flex w-full items-center gap-[0.65rem] rounded-[0.55rem] border-0',
                      'px-[0.68rem] py-[0.7rem] text-left text-[1rem] leading-[1.1]',
                      'transition-all duration-150 ease-in-out',
                      'group hover:translate-x-[1px]',
                      isActive
                        ? 'bg-brand-green-dark font-bold'
                        : 'bg-transparent font-normal hover:bg-brand-tint',
                      isCollapsed
                        ? 'min-[900px]:justify-center min-[900px]:gap-0 min-[900px]:px-[0.35rem]'
                        : '',
                    ].join(' ')}
                  >
                    <span
                      className={['grid h-[1.1rem] w-[1.1rem] shrink-0 place-items-center', isActive ? 'text-white' : 'text-white group-hover:text-ink'].join(' ')}
                      aria-hidden="true"
                    >
                      <Icon size={17} strokeWidth={2.3} />
                    </span>
                    <span
                      className={[
                        'min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap',
                        isActive ? 'font-bold text-white' : 'font-normal text-white group-hover:text-ink',
                        isCollapsed ? 'min-[900px]:hidden' : '',
                      ].join(' ')}
                    >
                      {known(item.label)}
                    </span>
                    {item.badge !== undefined && item.badge !== null ? (
                      <span
                        className={[
                          'flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1',
                          'bg-warning text-[11px] font-bold text-ink shadow-sm',
                          isCollapsed ? 'min-[900px]:hidden' : '',
                        ].join(' ')}
                      >
                        {item.badge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
      </nav>
    </aside>
  );
}

export default Sidebar;

