'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useConfig } from '@/lib/client';
import { useI18n } from '@/lib/i18n';
import { Page, TopBar } from '@/components/ui';

function ToolCard({ href, title, desc, tint, icon, external }: { href: string; title: string; desc: string; tint: string; icon: ReactNode; external?: boolean }) {
  return (
    <Link href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="card group flex min-h-44 flex-col gap-3 p-4 transition-colors hover:border-ink/30 active:bg-card2 sm:p-5">
      <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${tint}`}>{icon}</span>
      <span className="text-heading block text-xl font-bold leading-tight">{title}</span>
      <span className="block text-[0.95rem] leading-snug text-dim">{desc}</span>
    </Link>
  );
}

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export default function Home() {
  const { t } = useI18n();
  const config = useConfig();
  return (
    <>
      <TopBar title={t('appName')} logo />
      <Page>
        <p className="pt-2 text-xl text-dim">{t('chooseTool')}</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <ToolCard
          href="/studio"
          title={t('toolStudio')}
          desc={t('toolStudioDesc')}
          tint="bg-brand/15 text-brand"
          icon={
            <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
              {/* a key and a signature line */}
              <circle cx="15" cy="17" r="7" />
              <path d="M21 20l16 16M31 30l4-4M35 34l3-3" />
              <path d="M6 41c3-3 5 1 8-1s4-4 7-2 5 2 8 1" />
            </svg>
          }
        />
        <ToolCard
          href="/learn"
          title={t('toolLearn')}
          desc={t('toolLearnDesc')}
          tint="bg-mine/15 text-mine"
          icon={
            <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
              {/* script page with a speech bubble */}
              <path d="M12 6h16l8 8v14" />
              <path d="M28 6v8h8" />
              <path d="M12 6v36h12" />
              <path d="M17 20h12M17 26h8" />
              <path d="M28 32h14v9H36l-4 3v-3h-4z" />
            </svg>
          }
        />
        <ToolCard
          href="/chubbuck"
          title={t('toolChubbuck')}
          desc={t('toolChubbuckDesc')}
          tint="bg-other/15 text-other"
          icon={
            <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
              {/* table */}
              <rect x="6" y="9" width="36" height="30" rx="3" />
              <path d="M6 17h36M6 25h36M6 32h36M28 17v22M18 17v22" />
            </svg>
          }
        />
        <ToolCard
          href="/arc"
          title={t('toolArc')}
          desc={t('toolArcDesc')}
          tint="bg-rose-400/15 text-rose-300"
          icon={
            <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
              {/* a path through the scenes */}
              <path d="M8 38c6-2 6-12 12-13s6 6 12 3 4-16 8-18" />
              <circle cx="8" cy="38" r="2.5" />
              <circle cx="20" cy="25" r="2.5" />
              <circle cx="32" cy="28" r="2.5" />
              <circle cx="40" cy="10" r="2.5" />
            </svg>
          }
        />
        <ToolCard
          href="/steps"
          title={t('toolSteps')}
          desc={t('toolStepsDesc')}
          tint="bg-emerald-400/15 text-emerald-300"
          icon={
            <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
              {/* steps going up */}
              <path d="M6 40h9v-9h9v-9h9v-9h9" />
              <path d="M6 40h36" />
            </svg>
          }
        />
        <ToolCard
          href="/rehearsals"
          title={t('toolRehearsals')}
          desc={t('toolRehearsalsDesc')}
          tint="bg-orange-400/15 text-orange-300"
          icon={
            <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
              {/* calendar */}
              <rect x="7" y="10" width="34" height="31" rx="4" />
              <path d="M7 19h34M16 6v8M32 6v8" />
              <path d="M15 27h5M24 27h5M15 34h5" />
            </svg>
          }
        />
        <ToolCard
          href="/scenes"
          title={t('toolScenes')}
          desc={t('toolScenesDesc')}
          tint="bg-violet-400/15 text-violet-300"
          icon={
            <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
              {/* folder of scenes */}
              <path d="M6 14a3 3 0 0 1 3-3h9l4 5h17a3 3 0 0 1 3 3v17a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z" />
              <path d="M16 27h16M16 33h10" />
            </svg>
          }
        />
        <ToolCard
          href="/actions-game"
          title={t('toolActionsGame')}
          desc={t('toolActionsGameDesc')}
          tint="bg-sky-400/15 text-sky-300"
          icon={
            <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
              {/* two cards joined by an arrow */}
              <rect x="4" y="12" width="15" height="22" rx="2.5" />
              <rect x="29" y="12" width="15" height="22" rx="2.5" />
              <path d="M21 23h6M24 20l3 3-3 3" />
              <path d="M8 19h7M8 24h5M33 19h7M33 24h5" />
            </svg>
          }
        />
        <ToolCard
          href="https://padlet.com/shaharrozen/padlet-d4xy1dckcuzcjxk8"
          external
          title={t('toolPadlet')}
          desc={t('toolPadletDesc')}
          tint="bg-pink-400/15 text-pink-300"
          icon={
            <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
              {/* a board with pinned notes */}
              <rect x="6" y="8" width="36" height="32" rx="3" />
              <rect x="11" y="14" width="11" height="10" rx="1.5" />
              <rect x="26" y="14" width="11" height="7" rx="1.5" />
              <rect x="26" y="25" width="11" height="10" rx="1.5" />
              <rect x="11" y="28" width="11" height="7" rx="1.5" />
            </svg>
          }
        />
        {config?.admin && (
          <ToolCard
            href="/certificates"
            title={t('toolCertificates')}
            desc={t('toolCertificatesDesc')}
            tint="bg-emerald-400/15 text-emerald-300"
            icon={
              <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
                {/* a certificate with a ribbon */}
                <rect x="5" y="8" width="38" height="26" rx="2.5" />
                <path d="M12 16h18M12 22h12" />
                <circle cx="34" cy="31" r="5" />
                <path d="M31 35l-2 8 5-3 5 3-2-8" />
              </svg>
            }
          />
        )}
        </div>
        {config?.admin && (
          <Link href="/admin" className="btn mt-4 self-start">
            ⚙ {t('admin')}
          </Link>
        )}
      </Page>
    </>
  );
}
