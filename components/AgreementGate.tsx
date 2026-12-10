'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useConfig } from '@/lib/client';
import { useI18n } from '@/lib/i18n';

/**
 * The participation agreement: until it is signed, a strip at the top says how long is left (a week from
 * joining, and each January). After that only booking rehearsals in the studio is locked (see the diary).
 */
export default function AgreementGate({ children }: { children: ReactNode }) {
  const config = useConfig();
  const path = usePathname();
  const { t } = useI18n();
  const a = config?.agreement;
  if (!a || a.signed || config?.admin || path.startsWith('/agreement')) return <>{children}</>;

  const days = Math.max(1, Math.ceil((new Date(a.deadline).getTime() - Date.now()) / 86_400_000));
  const message = a.blocked ? t('agrRehearsalsLocked') : t(days === 1 ? 'agrDaysLeftOne' : 'agrDaysLeft').replace('{n}', String(days));
  return (
    <>
      <div className="sticky top-0 z-20 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-brand px-4 py-2 text-center text-white dark:text-[#1a0008]" role="status">
        <span className="font-semibold">{message}</span>
        <Link href="/agreement" className="rounded-lg bg-white/90 px-3 py-0.5 font-bold text-[#a0003a] dark:bg-[#1a0008] dark:text-white">
          {t('agrSignNow')}
        </Link>
      </div>
      {children}
    </>
  );
}
