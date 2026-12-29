import { useTranslations } from 'next-intl';
import { useKnownText } from '@/i18n/useKnownText';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';

interface LeadToolbarProps {
  search: string;
  activeTab: string;
  allLeadsCount: number;
  myLeadsCount: number;
  unassignedLeadsCount: number;
  onTabChange: (tab: string) => void;
  onShowAdvFilters: () => void;
  onClearFilters: () => void;
  onSearchSubmit: (search: string) => void;
}

function LeadToolbar({
  search,
  activeTab,
  allLeadsCount,
  myLeadsCount,
  unassignedLeadsCount,
  onTabChange,
  onShowAdvFilters,
  onClearFilters,
  onSearchSubmit,
}: LeadToolbarProps) {
  const known = useKnownText();
  const tx = useTranslations('app');
  const [localSearch, setLocalSearch] = useState(search);

  useEffect(() => {
    // Resyncs the local input value when the committed search prop changes
    // externally (e.g. cleared elsewhere) — has to stay independently editable
    // while the user types, so this can't be computed during render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLocalSearch(search);
  }, [search]);
  // Only tabs with something of their own: "All" repeats "My" when every lead is the
  // caller's, and an empty "My" or "Unassigned" is left out.
  const myTab = { key: 'my', label: 'My Leads', count: myLeadsCount };
  const shownTabs = [
    ...(allLeadsCount > myLeadsCount ? [{ key: 'all', label: 'All Leads', count: allLeadsCount }] : []),
    ...(myLeadsCount > 0 ? [myTab] : []),
    ...(unassignedLeadsCount > 0 ? [{ key: 'unassigned', label: 'Unassigned', count: unassignedLeadsCount }] : []),
  ];
  const tabs = shownTabs.length > 0 ? shownTabs : [myTab];
  const shownTab = tabs.some((t) => t.key === activeTab) ? activeTab : tabs[0]?.key;

  return (
    <>
      {/* search row */}
      <div className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-line-soft bg-white px-5 py-4 rounded-t-2xl">
        {/* Left side: Search input + Search button */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:max-w-lg font-semibold">
          <div className="relative flex flex-1 items-center rounded-lg border border-legacy-edeff1 bg-legacy-f6f8fa px-3 py-2.5 focus-within:ring-[.08em] focus-within:ring-green-600 focus-within:ring-offset-1">
            <Search size={18} className="absolute left-3 text-subtle" />
            <input
              type="text"
              placeholder={tx('searchByLeadIdOrPhoneNumber')}
              value={localSearch}
              onChange={e => setLocalSearch(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && onSearchSubmit(localSearch)}
              className="w-full bg-transparent pl-8 text-base text-ink placeholder-subtle font-normal focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => onSearchSubmit(localSearch)}
            className="flex sm:inline-flex items-center justify-center rounded-lg bg-brand-green px-6 py-2.5 text-base font-semibold text-white transition hover:bg-brand-green-dark active:scale-95 shrink-0"
          >
            {tx('search')}
          </button>
        </div>

        {/* Right side: Advanced Filters + Clear Filters */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-5 justify-between w-full md:w-auto font-bold">
          <button
            type="button"
            onClick={onShowAdvFilters}
            className="flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-6 py-2.5 text-base font-semibold text-gray-600 shadow-sm transition hover:bg-gray-50 active:scale-95 whitespace-nowrap"
          >
            <SlidersHorizontal size={18} className="text-muted" />
            {tx('advancedFilters')}
          </button>
          <button
            type="button"
            onClick={onClearFilters}
            className="text-base font-semibold text-brand-green transition hover:text-brand-green-dark whitespace-nowrap"
          >
            {tx('clearFilters')}
          </button>
        </div>
      </div>

      {/* tabs row */}
      <div className="flex items-center gap-8 px-8 pt-5 bg-white overflow-x-auto whitespace-nowrap [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] font-bold border-b border-gray-200">
        {tabs.map(t => {
          const isActive = shownTab === t.key;
          const formattedCount = t.count >= 1000
            ? (t.count / 1000).toFixed(1).replace(/\.0$/, '') + 'k'
            : t.count > 0 ? t.count.toString() : '—';

          const tabClass = isActive
            ? "relative pb-4 text-base font-semibold text-brand-green-dark transition-colors"
            : "relative pb-4 text-base font-medium text-gray-400 hover:text-gray-600 transition-colors";

          const badgeClass = isActive
            ? "ml-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-sm text-brand-green-dark border border-brand-green-dark/25"
            : "ml-1.5 rounded-full bg-gray-100 px-2.5 py-0.5 text-sm text-icon-slate border border-icon-slate/25";

          return (
            <button
              key={t.key}
              type="button"
              onClick={() => onTabChange(t.key)}
              className={tabClass}
            >
              {known(t.label)} <span className={badgeClass}>{formattedCount}</span>
              {isActive && <span className="absolute bottom-0 left-0 w-full h-[3px] bg-emerald-500 rounded-t-md " />}
            </button>
          );
        })}
      </div>
    </>
  );
}

export default LeadToolbar;
