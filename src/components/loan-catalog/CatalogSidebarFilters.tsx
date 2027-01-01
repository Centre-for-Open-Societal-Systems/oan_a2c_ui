'use client';

import { useKnownText } from '@/i18n/useKnownText';
import { isLoanApplicationsHidden } from '@/lib/featureFlags';
import { useTranslations } from 'next-intl';
import Button from '@/components/ui/Button';
import { Bookmark, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import type { CatalogFacets, CatalogFilters, CatalogStatusOption } from '@/types/loan-catalog';

interface CatalogSidebarFiltersProps {
  /** Options derived from the live catalog; null while loading or after a failure. */
  facets: CatalogFacets | null;
  /** True when the facets request failed — a different state from "no options". */
  hasFailed?: boolean;
  onRetry?: () => void;
  filters: CatalogFilters;
  onApply: (filters: CatalogFilters) => void;
  onReset: () => void;
  /**
   * Whether to offer the bookmarked-only filter. Opt-in: a view that cannot set
   * a bookmark must not offer to filter by one.
   */
  showBookmarkFilter?: boolean;
  /**
   * Approval statuses this view may filter by. Empty for the farmer catalog,
   * which only ever lists Active products.
   *
   * Passed in rather than built here so the shared catalog components keep no
   * seller vocabulary of their own — "Approved" is the bank's word for Active,
   * and it belongs with the badge presentation that already owns it.
   */
  statusOptions?: ReadonlyArray<CatalogStatusOption>;
}

function Section({
  title,
  children,
  defaultOpen = true,
}: {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const known = useKnownText();
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div>
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className={`flex items-center justify-between w-full group ${open ? 'mb-4' : ''}`}
      >
        <h3 className="text-md font-medium text-gray-900">{known(title)}</h3>
        <div className="w-6 h-6 rounded-full border border-gray-200 flex items-center justify-center transition-colors group-hover:border-gray-300">
          {open ? (
            <ChevronUp className="w-4 h-4 text-gray-500 group-hover:text-gray-700" />
          ) : (
            <ChevronDown className="w-4 h-4 text-gray-500 group-hover:text-gray-700" />
          )}
        </div>
      </button>
      {open && children}
    </div>
  );
}

function CustomRangeSlider({ min, max, step, value, onChange, ariaLabel }: {
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  ariaLabel: string;
}) {
  const known = useKnownText();
  const percentage = max > min ? ((value - min) / (max - min)) * 100 : 0;

  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={onChange}
      aria-label={known(ariaLabel)}
      className="w-full h-[6px] rounded-full appearance-none outline-none focus:outline-none transition-all cursor-pointer bg-gray-100
        [&::-webkit-slider-thumb]:appearance-none 
        [&::-webkit-slider-thumb]:w-5 
        [&::-webkit-slider-thumb]:h-5 
        [&::-webkit-slider-thumb]:bg-white 
        [&::-webkit-slider-thumb]:border-[3px] 
        [&::-webkit-slider-thumb]:border-brand-green 
        [&::-webkit-slider-thumb]:rounded-full 
        [&::-webkit-slider-thumb]:cursor-pointer
        [&::-webkit-slider-thumb]:shadow-sm
        [&::-moz-range-thumb]:appearance-none
        [&::-moz-range-thumb]:w-5 
        [&::-moz-range-thumb]:h-5 
        [&::-moz-range-thumb]:bg-white 
        [&::-moz-range-thumb]:border-[3px] 
        [&::-moz-range-thumb]:border-brand-green 
        [&::-moz-range-thumb]:rounded-full 
        [&::-moz-range-thumb]:cursor-pointer
        [&::-moz-range-thumb]:shadow-sm"
      style={{
        background: `linear-gradient(to right, var(--color-brand-green) 0%, var(--color-brand-green) ${percentage}%, var(--color-page) ${percentage}%, var(--color-page) 100%)`
      }}
    />
  );
}

const formatETB = (value: number) =>
  new Intl.NumberFormat('en-ET', { maximumFractionDigits: 0 }).format(value);

export default function CatalogSidebarFilters({ facets, hasFailed = false, onRetry, filters, onApply, onReset, showBookmarkFilter = false, statusOptions = [] }: CatalogSidebarFiltersProps) {
  const known = useKnownText();
  const tf = useTranslations('farmer');
  const hideLoanApplications = isLoanApplicationsHidden();
  // Draft state: the sidebar is an "apply" form, so nothing refetches until the
  // farmer commits. Seeded from the applied filters so reopening shows the truth.
  const [draft, setDraft] = useState<CatalogFilters>(filters);

  // Below `lg` the panel sits above the results, so it starts closed there to
  // keep the loans on screen. From `lg` up it is a sidebar and always open.
  const [isExpanded, setIsExpanded] = useState(false);
  const appliedCount = Object.entries(filters).filter(
    ([key, v]) => v !== undefined && !(hideLoanApplications && key === 'categories')
  ).length;

  // The applied filters can also change from outside this component — a reset on
  // the results side, or a future URL-driven filter — and the controls must not
  // keep showing selections that are no longer in effect. Adjusting state during
  // render is React's documented answer to "reset state when a prop changes"; an
  // effect would render the stale controls once before correcting them.
  const [lastApplied, setLastApplied] = useState<CatalogFilters>(filters);
  if (lastApplied !== filters) {
    setLastApplied(filters);
    setDraft(filters);
  }

  // Read defensively rather than behind an early return. These used to sit after
  // a `if (!facets) return`, which guaranteed the object; the bookmark filter
  // below renders whether or not the facets request landed, so the guard moved
  // onto the individual sections. Each fallback renders nothing rather than
  // throwing — including `tenures`, whose absence from the payload once took the
  // whole page down with a TypeError instead of dropping one section.
  const amountMax = facets?.amount_range?.max ?? 0;
  const amountMin = facets?.amount_range?.min ?? 0;
  const hasAmountRange = amountMax > amountMin;
  const rateCeiling = facets?.max_interest_rate ?? null;
  const tenures = facets?.tenures ?? [];
  const categories = hideLoanApplications ? [] : (facets?.categories ?? []);

  // A catalog with nothing in it has nothing to filter by. Saying so beats
  // rendering empty controls that look broken. Worded without naming the
  // catalog because this panel also serves a bank looking at its own products.
  const hasAnyFacet =
    hasAmountRange || rateCeiling !== null || tenures.length > 0 || categories.length > 0;

  return (
    <div className="h-fit bg-white rounded-2xl border border-gray-200 p-6 flex flex-col gap-5 border-line-soft shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)] hover:-translate-y-1 hover:shadow-lg transition-all text-sm">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">
          <span className="hidden lg:inline">{tf('filters')}</span>
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            aria-expanded={isExpanded}
            className="flex items-center gap-2 py-1 lg:hidden"
          >
            {tf('filters')}
            {appliedCount > 0 && (
              <span className="min-w-5 h-5 px-1 rounded-full bg-brand-green text-white text-xs flex items-center justify-center">
                {appliedCount}
              </span>
            )}
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </h2>
        <button
          onClick={() => {
            setDraft({});
            onReset();
          }}
          className="text-sm font-bold text-brand-green hover:text-brand-green-dark transition-colors"
        >
          <span className='font-semibold'>{tf('resetAll')}</span>
        </button>
      </div>

      <div className={`${isExpanded ? 'flex' : 'hidden'} lg:flex flex-col gap-5`}>
      <hr className="border-gray-200 -mx-6" />

      {/* Farmer-only. Gated on the host's ability to *set* a bookmark rather
          than on a role check here: a bank browsing its own products keeps no
          saved list, so the box would filter the panel down to nothing, and the
          cards it refers to carry no bookmark button either.

          Where it does render it renders in all three facet states below,
          failure included — it narrows by the farmer's own saved list, not by
          the shape of the catalog, so a facets outage must not be what hides the
          bookmarks the farmer opened this panel to find. */}
      {showBookmarkFilter && (
        <Section title={tf('bookmarks')}>
          <label className="flex items-center gap-2.5 text-sm font-medium text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.is_saved ?? false}
              onChange={(e) => {
                const next = { ...draft };
                if (e.target.checked) {
                  next.is_saved = true;
                } else {
                  // Deleted rather than set to false, as with the tenure chips:
                  // exactOptionalPropertyTypes treats absent and undefined as
                  // different types, and an `is_saved=0` on the wire would read
                  // as "products I have *not* saved" — not what unticking means.
                  delete next.is_saved;
                }
                setDraft(next);
              }}
              className="w-4 h-4 rounded accent-brand-green"
            />
            <Bookmark className="w-4 h-4 text-brand-green shrink-0" fill="currentColor" />
            <span className="flex-1">{tf('bookmarkedOnly')}</span>
          </label>
        </Section>
      )}

      {/* Bank-only, like Bookmarks is farmer-only — and rendered in every facet
          state for the same reason: the statuses are a fixed enum on
          A2C Loan Product, not something derived from the catalog, so a facets
          outage has no bearing on whether a bank can find its own archived
          products. */}
      {statusOptions.length > 0 && (
        <Section title={tf('status')}>
          <div className="flex flex-wrap gap-2">
            {statusOptions.map((option) => {
              const selected = draft.status === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    // One at a time: list_catalog takes a single status, so a
                    // multi-select here could not be sent honestly. Clicking the
                    // selected chip clears it, which is the only way back to the
                    // default without Reset All. Deleted rather than set to
                    // undefined — exactOptionalPropertyTypes treats absent and
                    // undefined as different types.
                    const next = { ...draft };
                    if (selected) {
                      delete next.status;
                    } else {
                      next.status = option.value;
                    }
                    setDraft(next);
                  }}
                  aria-pressed={selected}

                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${selected
                    ? 'bg-brand-green/8 text-brand-green border-brand-green'
                    : 'bg-white text-gray-700 border-gray-200 hover:border-brand-green'
                    }`}
                >
                  <span className='font-semibold'> {known(option.label)}</span>
                </button>
              );
            })}
          </div>
          {/* The endpoint's default for a bank user is every status but
              Archived. Without saying so, a bank that archived a product has no
              way to tell it from one that was deleted. */}
          <p className="mt-2.5 text-xs font-medium leading-relaxed text-gray-500">
            {tf('archivedProductsAreKeptOutOfThe')}
          </p>
        </Section>
      )}

      {/* Failure is checked before loading: a failed request also leaves `facets`
          null, and "Loading filters…" forever is the one thing worse than saying
          so. It is reported as a failure, too — substituting an all-empty facet
          set made the sidebar say "the catalog is empty", which is a statement
          about the catalog, not about the request that did not arrive. */}
      {hasFailed ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm font-medium text-gray-500">
            {tf('weCouldNotLoadTheRestOf')}
          </p>
          {onRetry && (
            <button
              onClick={onRetry}
              className="self-start text-sm font-bold text-brand-green hover:text-brand-green-dark transition-colors"
            >
              {tf('tryAgain')}
            </button>
          )}
        </div>
      ) : !facets ? (
        <p className="text-sm font-medium text-gray-500">{tf('loadingFilters')}</p>
      ) : !hasAnyFacet ? (
        // "The catalog is empty" is a statement about the catalog, so it is only
        // honest while nothing else in the panel contradicts it. The status chips
        // above are a fixed enum rather than something derived from the products,
        // so they render for a bank with nothing published — and saying there are
        // no filters directly beneath them would be describing a different panel.
        !(showBookmarkFilter || statusOptions.length > 0) ? (
          <p className="text-sm font-medium text-gray-500">
            {tf('noCatalogFiltersAvailableTheCatalogIs')}
          </p>
        ) : (
          <p className="text-sm font-medium text-gray-500">
            {tf('noLoanProductsToFilterByAmount')}
          </p>
        )
      ) : null}

      {hasAmountRange && (
        <Section title={tf('loanAmount')}>
          <div>
            <div className="flex justify-between text-xs font-bold text-gray-500 mb-2">
              <span>
                {tf('etb')}
                <br />
                {formatETB(amountMin)}
              </span>
              <span className="text-right">
                {tf('etb')}
                <br />
                {formatETB(amountMax)}
              </span>
            </div>
            <CustomRangeSlider
              min={amountMin}
              max={amountMax}
              step={Math.max(1, Math.round((amountMax - amountMin) / 100))}
              value={draft.max_amount ?? amountMax}
              onChange={(e) => setDraft({ ...draft, max_amount: Number(e.target.value) })}
              ariaLabel={known('Maximum loan amount')}
            />
            <div className="text-sm font-bold text-gray-700 mt-1">
              {tf('upToEtb')} {formatETB(draft.max_amount ?? amountMax)}
            </div>
          </div>
        </Section>
      )}

      {rateCeiling !== null && rateCeiling > 0 && (
        <Section title={tf('interestRate')}>
          <div>
            <CustomRangeSlider
              min={0}
              max={rateCeiling}
              step={0.5}
              value={draft.max_interest_rate ?? rateCeiling}
              onChange={(e) => setDraft({ ...draft, max_interest_rate: Number(e.target.value) })}
              ariaLabel={known('Maximum interest rate')}
            />
            <div className="text-sm font-bold text-gray-700 mt-1">
              {tf('upTo')} {draft.max_interest_rate ?? rateCeiling}%
            </div>
          </div>
        </Section>
      )}

      {tenures.length > 0 && (
        <Section title={tf('tenure')}>
          <div className="flex flex-wrap gap-2">
            {tenures.map((months) => {
              const selected = draft.tenure_months === months;
              return (
                <button
                  key={months}
                  onClick={() => {
                    // One chip at a time — the endpoint takes a tenure *span*, so a
                    // multi-select of non-adjacent tenures cannot be sent honestly.
                    // Clicking the selected chip clears it, which is the only way
                    // back to "any tenure" without Reset All. The key is deleted
                    // rather than set to undefined: exactOptionalPropertyTypes
                    // treats absent and undefined as different types.
                    const next = { ...draft };
                    if (selected) {
                      delete next.tenure_months;
                    } else {
                      next.tenure_months = months;
                    }
                    setDraft(next);
                  }}
                  aria-pressed={selected}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${selected
                    ? 'bg-brand-green/8 text-brand-green border-brand-green'
                    : 'bg-white text-gray-700 border-gray-200 hover:border-brand-green'
                    }`}
                >
                  <span className='font-medium'>{months} {tf('mon')}</span>
                </button>
              );
            })}
          </div>
        </Section>
      )}

      {categories.length > 0 && (
        <Section title={tf('loanTypes')}>
          <div className="flex flex-col gap-2">
            {categories.map((cat) => {
              const selected = draft.categories?.includes(cat.id) ?? false;
              return (
                <label
                  key={cat.id}
                  className="flex items-center gap-3 text-sm font-medium text-gray-700 cursor-pointer group"
                >
                  {/* Checkboxes, not a radio group: loan types are a union, and a
                      farmer looking for either a crop-input loan or an equipment
                      loan had to run the search twice. The old radio also needed
                      a click-the-selected-one-to-clear trick, because a radio
                      group with no "any" option is a one-way door; a checkbox
                      just unticks. */}
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={(e) => {
                      const current = draft.categories ?? [];
                      const next = { ...draft };
                      const remaining = e.target.checked
                        ? [...current, cat.id]
                        : current.filter((id) => id !== cat.id);
                      if (remaining.length > 0) {
                        next.categories = remaining;
                      } else {
                        // Deleted rather than left as an empty array, as with the
                        // bookmark box: an empty array counts as an active filter
                        // in `hasActiveFilters`, so the results panel would blame
                        // the filters for an empty catalog.
                        delete next.categories;
                      }
                      setDraft(next);
                    }}
                    className="w-4 h-4 rounded accent-brand-green shrink-0 cursor-pointer"
                  />
                  {/* The label the farmer reads; `cat.id` above is what the
                      endpoint filters on. */}
                  <span className="flex-1 group-hover:text-gray-900 transition-colors duration-200 text-sm font-medium">{cat.name}</span>
                  {cat.count !== undefined && (
                    <span className="text-sm font-bold text-gray-400">{cat.count}</span>
                  )}
                </label>
              );
            })}
          </div>
        </Section>
      )}

      {/* Hidden only when the panel holds nothing to commit. The bookmark
          checkbox and the status chips are each committable on their own, so a
          farmer keeps the button through a facets outage and a bank keeps it
          with an empty catalog — the one filter that finds its archived
          products must stay applicable. */}
      {(hasAnyFacet || showBookmarkFilter || statusOptions.length > 0) && (
        <Button
          onClick={() => {
            if (hideLoanApplications && draft.categories !== undefined) {
              const next = { ...draft };
              delete next.categories;
              onApply(next);
            } else {
              onApply(draft);
            }
            setIsExpanded(false);
          }}
          className="w-full rounded-lg"
        >
          <span className='font-semibold'>{tf('applyFilters')}</span>
        </Button>
      )}
      </div>
    </div>
  );
}
