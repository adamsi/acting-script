'use client';
import { useAuth } from '@clerk/nextjs';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { I18nProvider, type Lang } from '@/lib/i18n';
import { ThemeProvider, type Theme } from '@/lib/theme';
import AgreementGate from './AgreementGate';
import Landing from './Landing';

/** Signed-out visitors see the welcome screen; the app itself needs an account. */
function AuthGate({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  const path = usePathname();

  // the class-photo join link is for participants who may have no account
  if (path.startsWith('/sign-in') || path.startsWith('/sign-up') || path.startsWith('/join/')) return <>{children}</>;
  if (!isLoaded) return null;
  if (isSignedIn) return <AgreementGate>{children}</AgreementGate>;
  return <Landing />;
}

export default function Providers({ children, initialLang, initialTheme }: { children: ReactNode; initialLang: Lang; initialTheme: Theme }) {
  return (
    <I18nProvider initialLang={initialLang}>
      <ThemeProvider initialTheme={initialTheme}>
        <AuthGate>{children}</AuthGate>
      </ThemeProvider>
    </I18nProvider>
  );
}
