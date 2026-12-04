import type { Metadata, Viewport } from 'next';
import { ClerkProvider } from '@clerk/nextjs';
import { enUS, heIL } from '@clerk/localizations';
import { dark } from '@clerk/ui/themes';
import { Arimo } from 'next/font/google';
import { cookies } from 'next/headers';
import Providers from '@/components/Providers';
import { themeOf } from '@/lib/theme-core';
import './globals.css';

const arimo = Arimo({ subsets: ['hebrew', 'latin'], variable: '--font-arimo' });

export const metadata: Metadata = {
  title: 'צ׳בק',
  description: 'Tools for actors: learn a script with the other characters read aloud, and build a Chubbuck worksheet.',
};
export async function generateViewport(): Promise<Viewport> {
  const theme = themeOf((await cookies()).get('theme')?.value);
  return { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: theme === 'dark' ? '#0e1014' : '#ffffff' };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Hebrew unless the user chose English (the choice is kept in a cookie so the server knows it).
  const jar = await cookies();
  const lang = jar.get('lang')?.value === 'en' ? 'en' : 'he';
  // A white background unless the user chose the black one.
  const theme = themeOf(jar.get('theme')?.value);
  return (
    <html lang={lang} dir={lang === 'he' ? 'rtl' : 'ltr'} className={arimo.variable} data-theme={theme}>
      <body className="font-sans antialiased">
        <ClerkProvider
          dynamic
          signInUrl="/sign-in"
          signUpUrl="/sign-up"
          afterSignOutUrl="/"
          localization={lang === 'he' ? heIL : enUS}
          appearance={{ theme: theme === 'dark' ? dark : undefined, variables: { colorPrimary: '#fbbf24', colorPrimaryForeground: '#1a1300' } }}
        >
          <Providers initialLang={lang} initialTheme={theme}>{children}</Providers>
        </ClerkProvider>
      </body>
    </html>
  );
}
