import { useKnownText } from '@/i18n/useKnownText';
import { useTranslations } from 'next-intl';
// eslint-disable-next-line boundaries/dependencies -- TODO (2026-08-23): needs to be fixed later; hiding for now as this existed before our changes
import { selectLeadStatusesOptions } from '@/features/new-lead/store/newLeadSlice';
// eslint-disable-next-line boundaries/dependencies -- TODO (2026-08-23): needs to be fixed later; hiding for now as this existed before our changes
import { selectCategories } from '@/features/seller/store/loanProductsSlice';
import { useFitPopup } from '@/hooks/useFitPopup';
import { useModalA11y } from '@/hooks/useModalA11y';
import { useAppSelector } from '@/store/hooks';
import { Check, Filter } from 'lucide-react';
import { useEffect, useState } from 'react';


/* ─── LeadColFilterPopup ────────────────────────────────────────────── */
interface LeadColFilterPopupProps {
  col: string;
  anchorRef: React.RefObject<HTMLButtonElement | null>;
  initialSelected: string[];
  onApply: (selected: string[]) => void;
  onClose: () => void;
}

export function LeadColFilterPopup({ col, anchorRef, initialSelected = [], onApply, onClose }: LeadColFilterPopupProps) {
  const known = useKnownText();
  const tx = useTranslations('app');
  const [selected, setSelected] = useState<string[]>(initialSelected);
  // Only ever mounted while open, so it's always "open" from this hook's perspective.
  const popupRef = useModalA11y<HTMLDivElement>(true, onClose);
  useFitPopup(popupRef, true);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (popupRef.current && !popupRef.current.contains(e.target as Node) &&
        anchorRef.current && !anchorRef.current.contains(e.target as Node)) {
        onClose();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [anchorRef, onClose, popupRef]);


  const loanTypesOptions = useAppSelector(selectCategories).map((c) => c.term_name);
  const leadStatusesOptions = useAppSelector(selectLeadStatusesOptions);

  const opts = col === 'STATUS'
    ? leadStatusesOptions.filter(o => o !== 'All')
    : col === 'LOAN TYPE'
      ? loanTypesOptions
      : [];
  const toggle = (v: string) => setSelected(p => p.includes(v) ? p.filter(x => x !== v) : [...p, v]);

  return (
    <div
      ref={popupRef}
      role="dialog"
      aria-modal="true"
      aria-label={col === 'CALL START TIME' ? tx('filterByDate') : tx('filterBy', { column: known(col) })}
      tabIndex={-1}
      className="loan-filter-popup absolute top-full left-0 mt-2 z-[99] flex min-w-[240px] w-max flex-col rounded-xl border border-gray-200 bg-white shadow-xl normal-case tracking-normal text-gray-900"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center gap-2 border-b border-gray-100 px-5 py-4 text-sm font-bold text-gray-500 uppercase tracking-wide">
        <Filter size={16} className="text-brand-green" />
        {col === 'CALL START TIME' ? tx('filterByDateAlt') : `FILTER BY ${col}`}
      </div>
      <div className="flex min-h-0 flex-col max-h-[300px] overflow-y-auto font-medium">
        {opts.map((o, idx) => {
          const sel = selected.includes(o);
          return (
            <button
              key={o}
              type="button"
              onClick={e => { e.stopPropagation(); toggle(o); }}
              className={`flex items-center gap-4 px-5 py-3 text-[15px] font-medium transition-colors hover:bg-gray-50 text-ink-soft text-left ${idx !== opts.length - 1 ? 'border-b border-legacy-f3f3f3' : ''}`}
            >
              <span className={`inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[2px] border transition-all duration-200 ease-in-out rounded-sm ${sel ? 'border-brand-green bg-brand-green text-white' : 'border-subtle bg-white'}`}>
                <Check size={12} strokeWidth={3} className={`transition-all duration-200 ease-in-out rounded-sm  ${sel ? 'scale-100 opacity-100' : 'scale-50 opacity-0 rounded-sm'}`} />
              </span>
              <span className="flex-1 text-[15px] whitespace-normal">{o}</span>
            </button>
          );
        })}
      </div>
      <div className="flex items-center justify-between border-t border-gray-100 p-3 bg-gray-50/50 rounded-b-xl font-bold">
        <button
          type="button"
          onClick={() => { setSelected([]); onApply([]); onClose(); }}
          className="text-[17px] font-bold text-gray-500 hover:text-gray-600"
        >
          {tx('clear')}
        </button>
        <button
          type="button"
          onClick={() => { onApply(selected); onClose(); }}
          className="rounded-lg bg-brand-green px-5 py-2.5 text-[17px] font-bold text-white shadow-sm transition hover:bg-brand-green-dark"
        >
          {tx('apply')}
        </button>
      </div>
    </div>
  );
}
