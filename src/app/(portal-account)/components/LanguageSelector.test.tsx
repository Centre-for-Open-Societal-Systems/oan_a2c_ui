import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import am from '../../../../messages/am.json';
import { LanguageSelector } from './LanguageSelector';

// The real provider, so the locale under test is the one it is given.
vi.unmock('next-intl');

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

const show = () =>
  render(
    <NextIntlClientProvider locale="am" messages={am}>
      <LanguageSelector />
    </NextIntlClientProvider>
  );

afterEach(() => {
  cleanup();
  router.refresh.mockReset();
  vi.unstubAllGlobals();
});

describe('LanguageSelector', () => {
  it('shows the current language and offers only translated ones', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: /አማርኛ/ }));

    expect(screen.getAllByRole('menuitemradio').map((item) => item.getAttribute('lang'))).toEqual(['en', 'am', 'om']);
    expect(screen.getByRole('menuitemradio', { name: 'አማርኛ' })).toHaveAttribute('aria-checked', 'true');
  });

  it('saves the choice and re-renders the page', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    show();
    fireEvent.click(screen.getByRole('button', { name: /አማርኛ/ }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Afaan Oromoo' }));

    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(fetchMock).toHaveBeenCalledWith('/api/locale', expect.objectContaining({ body: '{"locale":"om"}' }));
  });
});
