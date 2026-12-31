import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import am from '../../../../messages/am.json';
import { LanguageSelector } from './LanguageSelector';

// The real provider, so the locale under test is the one it is given.
vi.unmock('next-intl');

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
const toast = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock('@/lib/toast', () => ({ toast }));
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
  toast.error.mockReset();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const choose = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name: /አማርኛ/ }));
  fireEvent.click(screen.getByRole('menuitemradio', { name }));
};

describe('LanguageSelector', () => {
  it.each([
    ['refuses', () => Promise.resolve({ ok: false, status: 429 })],
    ['cannot be reached', () => Promise.reject(new Error('offline'))],
  ])('says so, and logs why, when the server %s', async (_, respond) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(respond));
    show();
    choose('English');

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(am.language.failed));
    expect(log).toHaveBeenCalled();
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it('sends nothing when the current language is picked', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    show();
    choose('አማርኛ');

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('drops an earlier choice that is still on its way', () => {
    const fetchMock = vi.fn(() => new Promise<Response>(() => {}));
    vi.stubGlobal('fetch', fetchMock);
    show();
    choose('English');
    choose('Afaan Oromoo');

    const signals = fetchMock.mock.calls.map((call) => (call as unknown as [string, RequestInit])[1].signal);
    expect(signals.map((signal) => signal?.aborted)).toEqual([true, false]);
  });

  it('names the menu rather than the current language', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: /አማርኛ/ }));

    expect(screen.getByRole('menu')).toHaveAccessibleName(am.language.menuLabel);
  });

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
