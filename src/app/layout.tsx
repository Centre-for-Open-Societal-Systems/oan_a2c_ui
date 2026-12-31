import { isBankCatalogHidden, isLoanApplicationsHidden } from '@/lib/featureFlags';
import '@/styles/main.scss';
// Statically bundled so it loads as a same-origin <link>, not sonner's
// runtime-injected <style> tag — the latter has no way to carry our
// per-request CSP nonce and gets blocked under the strict style-src used in
// production (see buildCsp in src/proxy.ts).
import 'sonner/dist/styles.css';
import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale } from 'next-intl/server';
import { Noto_Sans_Ethiopic, Roboto, Space_Grotesk } from 'next/font/google';
import { Providers } from './providers';

const roboto = Roboto({
  weight: ['400', '500', '700'],
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

// Roboto has no Ethiopic letters. Not preloaded: only Amharic pages fetch it.
const notoEthiopic = Noto_Sans_Ethiopic({
  subsets: ['ethiopic'],
  variable: '--font-ethiopic',
  display: 'swap',
  preload: false,
});

export const metadata: Metadata = {
  title: 'Access to Credit System',
  description: 'Manage, filter, and process your lead and loan pipelines.',
  icons: {
    icon: '/favicon.png',
    shortcut: '/favicon.png',
    apple: '/favicon.png',
  },
};

// Force dynamic rendering so the per-request CSP nonce (set in src/proxy.ts)
// can be stamped onto Next's script tags.
export const dynamic = 'force-dynamic';

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();

  return (
    <html lang={locale} className={`${roboto.variable} ${spaceGrotesk.variable} ${notoEthiopic.variable} h-full antialiased`} data-hide-bank-catalog={isBankCatalogHidden()} data-hide-loan-applications={isLoanApplicationsHidden()} suppressHydrationWarning>
      <body className="font-body min-h-full flex flex-col antialiased" suppressHydrationWarning>
        <NextIntlClientProvider>
          <Providers>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
