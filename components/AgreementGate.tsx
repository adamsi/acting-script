'use client';
import { useAuth } from '@clerk/nextjs';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useConfig } from '@/lib/client';
import { useI18n } from '@/lib/i18n';
import { ThemeToggle } from './ThemeToggle';

/**
 * The participation agreement: until it is signed (a week from joining, and each January) a strip at the
 * top says how long is left; after that the app is blocked, except the agreement page itself.
 */
export default function AgreementGate({ children }: { children: ReactNode }) {
  const config = useConfig();
  const path = usePathname();
  const { t } = useI18n();
  const { signOut } = useAuth();
  const a = config?.agreement;
  if (!a || a.signed || config?.admin || path.startsWith('/agreement')) return <>{children}</>;

  if (a.blocked)
    return (
      <div className="flex min-h-dvh flex-col">
        <header className="flex items-center justify-between border-b border-line px-4 py-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-wide.jpg" alt="צ׳בק" width={360} height={235} className="h-12 w-auto rounded-lg" />
          <ThemeToggle />
        </header>
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-5 p-6 text-center">
          <span className="text-6xl" aria-hidden>
            🔒
          </span>
          <h1 className="text-brand text-2xl font-bold">{t('agrBlockedTitle')}</h1>
          <p className="text-lg text-dim">{t('agrBlockedText')}</p>
          <Link href="/agreement" className="btn btn-primary w-full text-xl">
            {t('agrSignNow')}
          </Link>
          <button className="btn btn-sm" onClick={() => signOut()}>
            {t('agrSignOut')}
          </button>
        </main>
      </div>
    );

  const days = Math.max(1, Math.ceil((new Date(a.deadline).getTime() - Date.now()) / 86_400_000));
  return (
    <>
      <div className="sticky top-0 z-20 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-brand px-4 py-2 text-center text-white dark:text-[#1a0008]" role="status">
        <span className="font-semibold">{t(days === 1 ? 'agrDaysLeftOne' : 'agrDaysLeft').replace('{n}', String(days))}</span>
        <Link href="/agreement" className="rounded-lg bg-white/90 px-3 py-0.5 font-bold text-[#a0003a] dark:bg-[#1a0008] dark:text-white">
          {t('agrSignNow')}
        </Link>
      </div>
      {children}
    </>
  );
}
