import { useTranslations } from 'next-intl';

// Bundled local assets — the CSP intentionally restricts img-src to 'self', so
// these decorative avatars stay same-origin (no external host, works offline).
const activeAgents = [
  '/bb4a5b79fae40c0a468fa967443678ee9eb31bee.jpg',
  '/c08326dd4541f98026723b0901e8ecaa33f73c17.jpg',
  '/15546d74033e37b4f05979285cbde9b0d8a08256.jpg',
];

interface LeftSidebarProps {
  /** Names the portal this panel fronts. It was hard-coded to "Field Agent
   *  Portal", so the bank and farmer sign-ins announced the wrong one. */
  badge: string;
}

export function LeftSidebar({ badge }: LeftSidebarProps) {
  const t = useTranslations('shell');

  return (
    <div className="w-full md:w-[45%] bg-[#0B6C43] p-6 sm:p-10 md:p-14 flex flex-col relative overflow-hidden">
      <div className="flex items-center space-x-3 mb-16 relative z-10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt={t('logoAlt')} width={1277} height={851} className="h-[28px] sm:h-[34px] w-auto shrink-0" />
        <div className="flex flex-col border-l-2 border-white/30 pl-3">
          <span className="text-[13px] font-bold text-white leading-tight tracking-wide">Ethiopia OpenAgriNet</span>
          <span className="text-[11px] text-white/80 font-medium leading-tight tracking-wide">{t('product')}</span>
        </div>
      </div>

      <div className="relative z-10 mb-8 md:mb-0">
        <span className="inline-block px-4 py-1.5 bg-white/10 text-white/90 text-[10px] font-bold tracking-wider rounded-full uppercase mb-8 border border-white/10">
          {badge}
        </span>
        <h1 className="text-4xl md:text-5xl font-bold text-white mb-6 leading-[1.2] tracking-tight">
          {t.rich('headline', { br: () => <br /> })}
        </h1>
        <p className="text-white/80 text-sm md:text-[15px] leading-relaxed max-w-sm font-medium pr-4">
          {t('tagline')}
        </p>
      </div>

      <div className="mt-8 md:mt-auto relative z-10 flex flex-col sm:flex-row items-start sm:items-center gap-3">
        <div className="flex -space-x-3">
          {activeAgents.map((src, index) => (
            <div key={index} className="w-10 h-10 rounded-full border-2 border-[#0B6C43] overflow-hidden flex items-center justify-center bg-white z-[3]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={t('agentAlt', { number: index + 1 })} width={80} height={80} className="w-full h-full object-cover" />
            </div>
          ))}
          <div className="w-10 h-10 rounded-full bg-[#1F2937] border-2 border-[#0B6C43] flex items-center justify-center text-[10px] font-bold text-white z-[0]">
            +2k
          </div>
        </div>
        <span className="text-xs text-white/70 font-medium">{t('activeAgents')}</span>
      </div>
    </div>
  );
}
