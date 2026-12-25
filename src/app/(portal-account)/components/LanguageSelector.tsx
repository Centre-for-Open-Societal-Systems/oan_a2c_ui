'use client';

import { useKnownText } from '@/i18n/useKnownText';
import { useClickOutside } from '@/hooks/useClickOutside';
import { Check } from 'lucide-react';
import { useCallback, useRef, useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import type { Locale } from '@/i18n/locales';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/toast';

interface Language {
  code: Locale;
  label: string;
  flagUrl: string;
}

const ENGLISH: Language = { code: 'en', label: 'English', flagUrl: '/images/flags/us.svg' };

const LANGUAGES: readonly Language[] = [
  ENGLISH,
  { code: 'am', label: 'አማርኛ', flagUrl: '/images/flags/et.svg' },
  { code: 'om', label: 'Afaan Oromoo', flagUrl: '/images/flags/et.svg' },
];

export function LanguageSelector() {
  const known = useKnownText();
  const locale = useLocale();
  const t = useTranslations('language');
  const router = useRouter();
  const [isSaving, startTransition] = useTransition();
  const activeLanguage = LANGUAGES.find((l) => l.code === locale) ?? ENGLISH;
  const [isLanguageMenuOpen, setIsLanguageMenuOpen] = useState(false);
  const languageMenuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const requestRef = useRef<AbortController | null>(null);

  const closeMenu = useCallback(() => setIsLanguageMenuOpen(false), []);
  useClickOutside(languageMenuRef, closeMenu, isLanguageMenuOpen);

  // The choice lives in a cookie the server reads, so save it and re-render.
  const handleSelect = async (code: Locale) => {
    setIsLanguageMenuOpen(false);
    triggerRef.current?.focus();
    // Only the latest choice counts: drop a request that is still on its way.
    requestRef.current?.abort();
    if (code === locale) return;
    const request = new AbortController();
    requestRef.current = request;
    try {
      const response = await fetch('/api/locale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locale: code }),
        signal: request.signal,
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      startTransition(() => router.refresh());
    } catch (error) {
      if (request.signal.aborted) return;
      logger.error('Changing the language failed:', error);
      toast.error(known(t('failed')));
    }
  };

  return (
    <div
      className="relative"
      ref={languageMenuRef}
      // A hand-rolled dropdown has to say what a native <select> says for free:
      // that it is expanded, which option is current, and that Escape closes it.
      onKeyDown={(event) => {
        if (event.key === 'Escape' && isLanguageMenuOpen) {
          event.stopPropagation();
          setIsLanguageMenuOpen(false);
          triggerRef.current?.focus();
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={isLanguageMenuOpen}
        aria-label={t('ariaLabel', { language: activeLanguage.label })}
        aria-busy={isSaving}
        onClick={() => setIsLanguageMenuOpen(!isLanguageMenuOpen)}
        className={`flex items-center gap-2 text-sm font-bold transition-all duration-300 group border rounded-full px-3.5 py-1.5 hover:shadow-sm cursor-pointer ${isLanguageMenuOpen ? 'border-[#16A34A] bg-[#16A34A]/5 text-[#16A34A] shadow-sm' : 'border-gray-300 bg-white text-gray-700 hover:border-[#16A34A] hover:bg-gray-50'}`}
      >
        <span className={`flex items-center justify-center w-4 h-4 transition-transform duration-300 ${isLanguageMenuOpen ? 'scale-110' : 'group-hover:scale-110 group-hover:-rotate-12'}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={activeLanguage.flagUrl} alt="" width={20} height={20} className="w-full h-full rounded-sm object-cover" />
        </span>
        <span className={`transition-colors duration-300 ${isLanguageMenuOpen ? 'text-[#16A34A]' : 'group-hover:text-[#16A34A]'}`}>{known(activeLanguage.label)}</span>
      </button>
      {isLanguageMenuOpen && (
        <div role="menu" aria-label={t('menuLabel')} className="absolute end-0 top-full mt-2 w-48 bg-white border border-gray-100 rounded-xl shadow-lg overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-200">
          {LANGUAGES.map((lang) => (
            <button
              type="button"
              key={lang.code}
              role="menuitemradio"
              aria-checked={activeLanguage.code === lang.code}
              lang={lang.code}
              onClick={() => void handleSelect(lang.code)}
              className="w-full text-start px-4 py-3 text-sm hover:bg-gray-50 flex items-center justify-between cursor-pointer"
            >
              <span className="flex items-center gap-2 group/item">
                <span className="flex items-center justify-center w-4 h-4 transition-transform duration-300 group-hover/item:scale-125 group-hover/item:rotate-12">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={lang.flagUrl} alt="" width={20} height={20} className="w-full h-full rounded-sm object-cover" />
                </span>
                <span className={activeLanguage.code === lang.code ? 'font-bold' : ''}>{known(lang.label)}</span>
              </span>
              {activeLanguage.code === lang.code && <Check className="w-4 h-4 text-[#16A34A]" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
