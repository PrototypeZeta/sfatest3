import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { Inter, Noto_Sans_JP } from 'next/font/google';
import './globals.css';
import { AppShell } from '@/components/AppShell';
import { AuthProvider } from '@/components/AuthContext';
import { CurrencyProvider } from '@/components/CurrencyContext';
import { I18nProvider } from '@/lib/i18n';
import { DisplayPrefsProvider } from '@/lib/displayPrefs';
import { AnalyticsScripts } from '@/components/AnalyticsScripts';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const notoSansJP = Noto_Sans_JP({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-sans-jp',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Zeta SFA | 汎用SFA & CRMプラットフォーム',
  description:
    'リード・取引先・取引先責任者・商談パイプライン・活動履歴・見積りを一元管理するモダンSFA & CRM',
};

const PREFS_INIT_SCRIPT = `(function(){try{var c=document.cookie;var m=function(n){var r=c.match(new RegExp('(?:^|; )'+n+'=([^;]*)'));return r?decodeURIComponent(r[1]):null;};var f=m('zeta_sfa_font');if(f==='sm'||f==='md'||f==='lg'){document.documentElement.dataset.font=f;}var d=m('zeta_sfa_density');if(d==='compact'||d==='normal'||d==='relaxed'){document.documentElement.dataset.density=d;}var l=m('zeta_sfa_locale');if(l==='ja'||l==='en'){document.documentElement.lang=l;}var th=m('zeta_sfa_theme');var dark=th==='dark'||((!th||th==='system')&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);var resolved=dark?'dark':'light';document.documentElement.dataset.theme=resolved;document.documentElement.style.colorScheme=resolved;}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ja"
      suppressHydrationWarning
      className={`${inter.variable} ${notoSansJP.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREFS_INIT_SCRIPT }} />
      </head>
      <body className="antialiased">
        <Suspense fallback={<div className="min-h-screen bg-[#f4f6f9]" />}>
          <AnalyticsScripts />
          <DisplayPrefsProvider>
            <I18nProvider>
              <AuthProvider>
                <CurrencyProvider>
                  <AppShell>{children}</AppShell>
                </CurrencyProvider>
              </AuthProvider>
            </I18nProvider>
          </DisplayPrefsProvider>
        </Suspense>
      </body>
    </html>
  );
}
