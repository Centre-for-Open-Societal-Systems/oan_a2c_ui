import '@testing-library/jest-dom/vitest';
import { createTranslator } from 'next-intl';
import { vi } from 'vitest';
import en from './messages/en.json';

// Components under test read the English catalog without needing a provider.
vi.mock('next-intl', async (importOriginal) => {
  // One translator per namespace, so it is as stable across renders as the real one.
  const translators = new Map<string | undefined, unknown>();
  return {
    ...(await importOriginal<typeof import('next-intl')>()),
    useLocale: () => 'en',
    useTranslations: (namespace?: string) => {
      if (!translators.has(namespace)) {
        translators.set(
          namespace,
          createTranslator({ locale: 'en', messages: en, namespace: namespace as never })
        );
      }
      return translators.get(namespace);
    },
  };
});
