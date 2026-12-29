import { useTranslations } from 'next-intl';

interface LeftSidebarProps {
  /** Names the portal this panel fronts. It was hard-coded to "Field Agent
   *  Portal", so the bank and farmer sign-ins announced the wrong one. */
  badge: string;
}

export function LeftSidebar({ badge }: LeftSidebarProps) {
  const t = useTranslations('shell');

  return (
    <div className="w-full md:w-[45%] bg-brand-green md:border-r border-b md:border-b-0 border-brand-green-dark p-6 sm:p-10 md:p-14 flex flex-col relative overflow-hidden">
      <div className="mb-16 relative z-10">
        <div className="inline-flex rounded-xl bg-white px-4 py-2.5 shadow-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-full.png" alt="Ethiopian ARTI" className="h-9 sm:h-10 w-auto" />
        </div>
      </div>

      <div className="relative z-10 mb-8 md:mb-0">
        <span className="inline-block px-4 py-1.5 bg-brand-tint text-brand-green-dark text-[10px] font-bold tracking-wider rounded-full uppercase mb-8 border border-brand-green-dark/25">
          {badge}
        </span>
        <h1 className="text-4xl md:text-5xl font-bold text-white mb-6 leading-[1.2] tracking-tight">
          {t.rich('headline', { br: () => <br /> })}
        </h1>
        <p className="text-white text-sm md:text-[15px] leading-relaxed max-w-sm font-medium pr-4">
          {t('tagline')}
        </p>
      </div>
    </div>
  );
}
