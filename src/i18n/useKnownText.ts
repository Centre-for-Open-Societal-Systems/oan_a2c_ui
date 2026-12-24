'use client';

import { useTranslations } from 'next-intl';
import en from '../../messages/en.json';

const KEY_BY_ENGLISH = new Map(Object.entries(en.known).map(([key, text]) => [text, key]));

/**
 * Translates a sentence that arrives as English text: portal settings,
 * validation rules and server routes. Listed in the `known` namespace of the
 * catalogs; anything not listed (a message the backend made up) is shown as sent.
 */
export function useKnownText() {
  const t = useTranslations('known');
  return (text: string): string => {
    const key = KEY_BY_ENGLISH.get(text);
    return key ? t(key) : text;
  };
}
