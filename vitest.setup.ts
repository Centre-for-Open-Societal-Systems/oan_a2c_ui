import '@testing-library/jest-dom/vitest';
import { createTranslator } from 'next-intl';
import { vi } from 'vitest';
import en from './messages/en.json';

// Components under test read the English catalog without needing a provider.
vi.mock('next-intl', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next-intl')>()),
  useLocale: () => 'en',
  useTranslations: (namespace?: string) =>
    createTranslator({ locale: 'en', messages: en, namespace: namespace as never }),
}));
