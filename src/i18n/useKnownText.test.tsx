import { cleanup, renderHook } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import am from '../../messages/am.json';
import { useKnownText } from './useKnownText';

// The real provider, so the locale under test is the one it is given.
vi.unmock('next-intl');

afterEach(cleanup);

const amharic = () =>
  renderHook(() => useKnownText(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <NextIntlClientProvider locale="am" messages={am}>
        {children}
      </NextIntlClientProvider>
    ),
  }).result.current;

describe('useKnownText', () => {
  it('translates a listed sentence', () => {
    expect(amharic()('Email')).toBe(am.known.labelEmail);
  });

  it('shows anything else as it was sent', () => {
    expect(amharic()('A message the backend made up')).toBe('A message the backend made up');
  });
});
