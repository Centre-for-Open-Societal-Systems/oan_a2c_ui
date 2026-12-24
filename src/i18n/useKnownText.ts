import { useCallback } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import sentences from './knownSentences.json';

const KEY_BY_ENGLISH = new Map(Object.entries(sentences).map(([key, text]) => [text, key]));

/**
 * Translates a sentence that arrives as English text: portal settings,
 * validation rules and server routes. `knownSentences.json` holds the English
 * wording and the `known` namespace of each other catalog holds the
 * translations. Anything not listed (a message the backend made up) is shown as
 * sent. `knownSentences.test.ts` fails when the app's wording and the list part.
 */
export function useKnownText(): (text: string) => string {
  const locale = useLocale();
  const t = useTranslations('known');
  // Stable between renders: it is a dependency of callbacks that load data.
  return useCallback(
    (text: string) => {
      const key = locale === 'en' ? undefined : KEY_BY_ENGLISH.get(text);
      return key ? t(key) : text;
    },
    [locale, t]
  );
}
