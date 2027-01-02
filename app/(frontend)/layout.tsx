import ThemeProviderClient from '../components/ThemeProviderClient';
import LocaleProvider, { Locale } from '../i18n/LocaleProvider';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { Analytics } from '@vercel/analytics/next';
import { Montserrat } from 'next/font/google';
import Script from 'next/script';
import '../globals.css';
import Header from '../components/Header';
import Footer from '../components/Footer';

import NextAuthProvider from '../components/NextAuthProvider';
import { Toaster } from 'sonner';
import UserProgressSync from '../components/Learning/UserProgressSync';
import PWAInstallPrompt from '../components/PWAInstallPrompt';
import ServiceWorkerRegistrar from '../components/ServiceWorkerRegistrar';
import HtmlLangSync from '../components/HtmlLangSync';
import { cookies } from 'next/headers';
import { getLightSession } from '../../lib/auth-session-light';
import en from '../../locales/en.json';
import ro from '../../locales/ro.json';

const serverDictionaries: Partial<Record<Locale, Record<string, unknown>>> = {
  en: en as Record<string, unknown>,
  ro: ro as Record<string, unknown>,
};

const montserrat = Montserrat({
  variable: '--font-montserrat',
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700', '800', '900'],
  display: 'swap',
});

export const metadata = {
  title: {
    default: 'AlgoRythmics - From Dance to Code',
    template: '%s | AlgoRythmics',
  },
  description:
    'Learn algorithms through dance and interactive visualizations. AlgoRythmics makes computer science accessible and fun.',
  keywords: 'algorithms, sorting, computer science, dance, education, coding, visualizer',
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://www.algo-rythmics.com'),
  openGraph: {
    title: 'AlgoRythmics - From Dance to Code',
    description:
      'Learn algorithms through dance and interactive visualizations. AlgoRythmics makes computer science accessible and fun.',
    siteName: 'AlgoRythmics',
    locale: 'hu',
    type: 'website',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'AlgoRythmics - From Dance to Code',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AlgoRythmics - From Dance to Code',
    description:
      'Learn algorithms through dance and interactive visualizations. AlgoRythmics makes computer science accessible and fun.',
    images: ['/og-image.png'],
  },
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'AlgoRythmics',
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport = {
  themeColor: '#269984',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default async function FrontendLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const session = await getLightSession(cookieStore);
  const rawLocale = cookieStore.get('locale')?.value;
  const locale: Locale =
    rawLocale === 'en' || rawLocale === 'hu' || rawLocale === 'ro' ? rawLocale : 'hu';
  // LocaleProvider statically bundles hu.json on the client, so avoid duplicating it in the RSC payload
  const initialDictionary = locale === 'hu' ? undefined : serverDictionaries[locale];
  const clarityProjectId = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID;

  return (
    <html lang={locale} suppressHydrationWarning>
      <head data-clarity-unmask="true">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              name: 'AlgoRythmics',
              alternateName: ['AlgoRythmics - From Dance to Code'],
              url: process.env.NEXT_PUBLIC_APP_URL || 'https://www.algo-rythmics.com',
            }),
          }}
        />
      </head>
      <body
        className={`${montserrat.variable} antialiased min-h-screen flex flex-col bg-white dark:bg-[#0a0a0a] text-black dark:text-white`}
      >
        {clarityProjectId && (
          <Script
            id="microsoft-clarity"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `
                (function(c,l,a,r,i,t,y){
                    c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
                    t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
                    y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
                })(window, document, "clarity", "script", "${clarityProjectId}");
              `,
            }}
          />
        )}
        <NextAuthProvider session={session}>
          <ThemeProviderClient>
            <LocaleProvider initialLocale={locale} initialDictionary={initialDictionary}>
              <HtmlLangSync />
              <UserProgressSync />
              <Header />
              <main className="flex-1 pt-[var(--header-height)]">{children}</main>
              <Footer />
              <Toaster position="bottom-left" richColors />
              <PWAInstallPrompt />
              <ServiceWorkerRegistrar />
            </LocaleProvider>
          </ThemeProviderClient>
        </NextAuthProvider>
        <SpeedInsights />
        <Analytics />
      </body>
    </html>
  );
}
