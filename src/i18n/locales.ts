export const LOCALES = ['en', 'am', 'om'] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';

/** Cookie holding the chosen language. There are no locale segments in URLs. */
export const LOCALE_COOKIE = 'oan_locale';

export function isLocale(value: unknown): value is Locale {
  return LOCALES.some((locale) => locale === value);
}
