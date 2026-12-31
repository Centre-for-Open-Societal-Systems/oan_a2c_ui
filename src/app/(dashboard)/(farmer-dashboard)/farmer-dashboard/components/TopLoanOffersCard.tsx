'use client';
import { useTranslations } from 'next-intl';
import { isLoanApplicationsHidden } from '@/lib/featureFlags';
import { toProxiedFileUrl } from '@/lib/utils';
import { ArrowRight, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { TopOffer } from './topOffers';

export type { TopOffer };

const FALLBACK_COLOR_PALETTES = [
  'bg-emerald-100 text-brand-green-dark border-brand-green-dark/25',
  'bg-blue-100 text-icon-blue border-icon-blue/25',
  'bg-amber-100 text-icon-gold border-icon-gold/25',
  'bg-purple-100 text-icon-violet border-icon-violet/25',
  'bg-rose-100 text-icon-red border-icon-red/25',
  'bg-teal-100 text-icon-cyan border-icon-cyan/25',
  'bg-indigo-100 text-icon-violet border-icon-violet/25',
  'bg-orange-100 text-icon-orange border-icon-orange/25',
];

function getBankColorClass(bankName: string): string {
  let hash = 0;
  for (let i = 0; i < bankName.length; i++) {
    hash = (hash << 5) - hash + bankName.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % FALLBACK_COLOR_PALETTES.length;
  return FALLBACK_COLOR_PALETTES[index] ?? 'bg-emerald-100 text-brand-green-dark border-brand-green-dark/25';
}

function getBankInitials(bankName: string): string {
  const words = bankName.trim().split(/\s+/).filter(Boolean);
  const firstWord = words[0];
  if (!firstWord) return 'BK';
  const secondWord = words[1];
  if (!secondWord) return firstWord.slice(0, 2).toUpperCase();
  const firstChar = firstWord[0] ?? '';
  const secondChar = secondWord[0] ?? '';
  return (firstChar + secondChar).toUpperCase() || 'BK';
}

export default function TopLoanOffersCard({ offers = [] }: { offers?: TopOffer[] | undefined }) {
  const tf = useTranslations('farmer');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  // The carousel advances on its own, which is fine to watch and hostile to
  // click: an offer can slide out from under the pointer mid-reach, and the
  // farmer lands on a loan they were not looking at. Hovering or focusing holds
  // it still — now that a slide is a link, that is the difference between a
  // carousel and a trap.
  const [isPaused, setIsPaused] = useState(false);

  // Automatic scrolling
  useEffect(() => {
    if (offers.length <= 1 || isPaused) return;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % offers.length);
    }, 4000); // changes every 4 seconds
    return () => clearInterval(timer);
  }, [offers.length, isPaused]);

  // Guards against an index left over from a longer list. Nothing shortens the
  // list today, but an out-of-range index slides the track to a blank slot
  // rather than failing loudly, so it is cheap to rule out.
  const activeIndex = offers.length > 0 ? Math.min(currentIndex, offers.length - 1) : 0;

  if (offers.length === 0) {
    return (
      <div className="bg-white rounded-2xl shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)] border border-line-soft p-6 flex flex-col h-full items-center justify-center">
        <p className="text-gray-400 font-medium">{tf('noLoanOffersAvailable')}</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)] border border-line-soft p-6 flex flex-col h-full hover:-translate-y-1 hover:shadow-lg transition-all">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-bold text-gray-900">{tf('topLoanOffers')}</h3>
        {/* The rest of the catalogue, for a farmer who would rather compare than
            take the pick at the top. */}
        <Link
          href="/discover-loans"
          className="inline-flex items-center gap-0.5 text-[13px] font-bold text-brand-green hover:text-brand-green-dark transition-colors"
        >
          {tf('seeAll')}
          <ChevronRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Carousel Container */}
      <div
        className="border border-gray-100 rounded-xl relative flex-1 flex flex-col overflow-hidden bg-gray-50/30"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onFocus={() => setIsPaused(true)}
        onBlur={() => setIsPaused(false)}
      >

        {/* Sliding Track */}
        <div
          className="flex transition-transform duration-500 ease-in-out h-full"
          style={{ transform: `translateX(-${activeIndex * 100}%)` }}
        >
          {offers.map((offer, index) => {
            const proxiedBankLogo = toProxiedFileUrl(offer.bank_logo);
            const colorClass = getBankColorClass(offer.bank);
            const initials = getBankInitials(offer.bank);
            const hasValidImage = Boolean(proxiedBankLogo && !imgErrors[offer.id]);
            const isActive = index === activeIndex;
            const hideApplications = isLoanApplicationsHidden();
            const slideContent = (
              <>
                <div className="flex items-start justify-between gap-2 mb-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold shrink-0 overflow-hidden border ${
                        hasValidImage ? 'bg-white border-gray-100' : colorClass
                      }`}
                    >
                      {hasValidImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={proxiedBankLogo}
                          alt={offer.bank}
                          className="w-full h-full object-cover"
                          onError={() => {
                            setImgErrors((prev) => ({ ...prev, [offer.id]: true }));
                          }}
                        />
                      ) : (
                        <span>{initials}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] text-gray-500 font-bold uppercase tracking-wider truncate max-w-[150px]" title={offer.bank}>
                        {offer.bank}
                      </div>
                      <div className="text-sm font-bold text-gray-900 truncate max-w-[150px]" title={offer.loan_product_name}>
                        {offer.loan_product_name}
                      </div>
                    </div>
                  </div>
                  {/* The position, not a decoration. These are ranked by rate,
                      then amount, then tenure, and "#1" says so where a "Top"
                      pill on every slide said nothing. */}
                  <span className="text-[12px] font-bold px-2 py-1 rounded-full text-brand-green-dark border border-brand-green-dark/25 bg-green-50 shrink-0">
                    #{index + 1}
                  </span>
                </div>

                <div className="flex items-center justify-between mt-auto pt-4 border-t border-gray-50">
                  <div>
                    <div className="text-lg font-bold text-gray-900">
                      {tf('etb')} {offer.max_loan_amount?.toLocaleString() || 0}
                    </div>
                    <div className="text-[12px] font-medium text-gray-400">{tf('maxAmount')}</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold text-gray-900">{offer.interest_rate}%</div>
                    <div className="text-[12px] font-medium text-gray-400">{tf('interest')}</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold text-gray-900">{offer.max_tenure_months} {tf('mo')}</div>
                    <div className="text-[12px] font-medium text-gray-400">{tf('tenure')}</div>
                  </div>
                </div>

                {/* Sits above the dots, which are absolutely positioned over the
                    bottom of the track. */}
                {!hideApplications && (
                  <div className="flex items-center justify-center gap-1.5 mt-3 mb-2 text-[13px] font-bold text-brand-green opacity-80 group-hover:opacity-100 transition-opacity">
                    {tf('applyNow')}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                )}
              </>
            );

            if (hideApplications) {
              return (
                <div
                  key={offer.id}
                  aria-hidden={!isActive}
                  className={`group w-full shrink-0 flex flex-col justify-between p-4 h-full rounded-xl ${
                    isActive ? '' : 'pointer-events-none'
                  }`}
                >
                  {slideContent}
                </div>
              );
            }

            return (
              /* One click from the dashboard to this loan's application. The
                 whole slide is the target rather than a button in the corner of
                 it: the offer is what the farmer is reading, so the offer is
                 what should be clickable.

                 Off-screen slides are inert. They stay in the DOM because that
                 is what makes the track slide, and without this a farmer tabbing
                 past the carousel would walk through four invisible links to
                 loans they cannot see. */
              <Link
                key={offer.id}
                href={`/discover-loans/apply/${offer.id}`}
                aria-hidden={!isActive}
                tabIndex={isActive ? 0 : -1}
                aria-label={tf('applyFor', { product: offer.loan_product_name ?? '', bank: offer.bank ?? '' })}
                className={`group w-full shrink-0 flex flex-col justify-between p-4 h-full rounded-xl transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-green focus-visible:ring-inset ${
                  isActive ? '' : 'pointer-events-none'
                }`}
              >
                {slideContent}
              </Link>
            );
          })}
        </div>

        {/* Dots */}
        {offers.length > 1 && (
          <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
            {offers.map((offer, i) => (
              <button
                key={offer.id}
                type="button"
                onClick={() => setCurrentIndex(i)}
                className={`w-1.5 h-1.5 rounded-full transition-all ${
                  activeIndex === i ? 'bg-green-500 w-3' : 'bg-gray-300'
                }`}
                aria-label={tf('goToSlide', { number: i + 1 })}
              />
            ))}
          </div>
        )}

      </div>

    </div>
  );
}
