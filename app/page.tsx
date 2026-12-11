'use client';
import { useAuth } from '@clerk/nextjs';
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useConfig } from '@/lib/client';
import { useI18n, type Key } from '@/lib/i18n';
import { moveTool, orderTools, toolOrderKey } from '@/lib/tool-order';
import { Page, TopBar } from '@/components/ui';

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

interface Tool {
  id: string;
  href: string;
  external?: boolean;
  /** shown to admins only */
  admin?: boolean;
  title: Key;
  desc: Key;
  tint: string;
  icon: ReactNode;
}

/** The tools on the main screen, in their default order (the first is on the right in Hebrew). */
const TOOLS: Tool[] = [
  {
    id: 'learn',
    href: '/learn',
    title: 'toolLearn',
    desc: 'toolLearnDesc',
    tint: 'bg-mine/15 text-mine',
    icon: (
      <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
        {/* script page with a speech bubble */}
        <path d="M12 6h16l8 8v14" />
        <path d="M28 6v8h8" />
        <path d="M12 6v36h12" />
        <path d="M17 20h12M17 26h8" />
        <path d="M28 32h14v9H36l-4 3v-3h-4z" />
      </svg>
    ),
  },
  {
    id: 'chubbuck',
    href: '/chubbuck',
    title: 'toolChubbuck',
    desc: 'toolChubbuckDesc',
    tint: 'bg-other/15 text-other',
    icon: (
      <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
        {/* table */}
        <rect x="6" y="9" width="36" height="30" rx="3" />
        <path d="M6 17h36M6 25h36M6 32h36M28 17v22M18 17v22" />
      </svg>
    ),
  },
  {
    id: 'arc',
    href: '/arc',
    title: 'toolArc',
    desc: 'toolArcDesc',
    tint: 'bg-rose-400/15 text-rose-300',
    icon: (
      <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
        {/* a path through the scenes */}
        <path d="M8 38c6-2 6-12 12-13s6 6 12 3 4-16 8-18" />
        <circle cx="8" cy="38" r="2.5" />
        <circle cx="20" cy="25" r="2.5" />
        <circle cx="32" cy="28" r="2.5" />
        <circle cx="40" cy="10" r="2.5" />
      </svg>
    ),
  },
  {
    id: 'steps',
    href: '/steps',
    title: 'toolSteps',
    desc: 'toolStepsDesc',
    tint: 'bg-emerald-400/15 text-emerald-300',
    icon: (
      <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
        {/* steps going up */}
        <path d="M6 40h9v-9h9v-9h9v-9h9" />
        <path d="M6 40h36" />
      </svg>
    ),
  },
  {
    id: 'rehearsals',
    href: '/rehearsals',
    title: 'toolRehearsals',
    desc: 'toolRehearsalsDesc',
    tint: 'bg-orange-400/15 text-orange-300',
    icon: (
      <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
        {/* calendar */}
        <rect x="7" y="10" width="34" height="31" rx="4" />
        <path d="M7 19h34M16 6v8M32 6v8" />
        <path d="M15 27h5M24 27h5M15 34h5" />
      </svg>
    ),
  },
  {
    id: 'meetings',
    href: '/meetings',
    title: 'toolMeetings',
    desc: 'toolMeetingsDesc',
    tint: 'bg-brand/15 text-brand',
    icon: (
      <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
        {/* two chairs facing each other, and a clock */}
        <circle cx="34" cy="13" r="7" />
        <path d="M34 9v4l3 2" />
        <path d="M8 22v18M8 32h10v8M18 26v6" />
        <path d="M40 30v10M40 34H30v6M30 28v6" />
      </svg>
    ),
  },
  {
    id: 'scenes',
    href: '/scenes',
    title: 'toolScenes',
    desc: 'toolScenesDesc',
    tint: 'bg-violet-400/15 text-violet-300',
    icon: (
      <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
        {/* folder of scenes */}
        <path d="M6 14a3 3 0 0 1 3-3h9l4 5h17a3 3 0 0 1 3 3v17a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z" />
        <path d="M16 27h16M16 33h10" />
      </svg>
    ),
  },
  {
    id: 'actions-game',
    href: '/actions-game',
    title: 'toolActionsGame',
    desc: 'toolActionsGameDesc',
    tint: 'bg-sky-400/15 text-sky-300',
    icon: (
      <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
        {/* two cards joined by an arrow */}
        <rect x="4" y="12" width="15" height="22" rx="2.5" />
        <rect x="29" y="12" width="15" height="22" rx="2.5" />
        <path d="M21 23h6M24 20l3 3-3 3" />
        <path d="M8 19h7M8 24h5M33 19h7M33 24h5" />
      </svg>
    ),
  },
  {
    id: 'audition',
    href: '/audition',
    title: 'toolAudition',
    desc: 'toolAuditionDesc',
    tint: 'bg-red-400/15 text-red-300',
    icon: (
      <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
        {/* a phone on its side, recording */}
        <rect x="5" y="13" width="38" height="22" rx="4" />
        <circle cx="24" cy="24" r="5" />
        <circle cx="36" cy="18" r="1.5" fill="currentColor" />
        <path d="M24 35v7M18 42h12" />
      </svg>
    ),
  },
  {
    id: 'padlet',
    href: 'https://padlet.com/shaharrozen/padlet-d4xy1dckcuzcjxk8',
    external: true,
    title: 'toolPadlet',
    desc: 'toolPadletDesc',
    tint: 'bg-pink-400/15 text-pink-300',
    icon: (
      <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
        {/* a board with pinned notes */}
        <rect x="6" y="8" width="36" height="32" rx="3" />
        <rect x="11" y="14" width="11" height="10" rx="1.5" />
        <rect x="26" y="14" width="11" height="7" rx="1.5" />
        <rect x="26" y="25" width="11" height="10" rx="1.5" />
        <rect x="11" y="28" width="11" height="7" rx="1.5" />
      </svg>
    ),
  },
  {
    id: 'studio',
    href: '/studio',
    title: 'toolStudio',
    desc: 'toolStudioDesc',
    tint: 'bg-brand/15 text-brand',
    icon: (
      <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
        {/* a key and a signature line */}
        <circle cx="15" cy="17" r="7" />
        <path d="M21 20l16 16M31 30l4-4M35 34l3-3" />
        <path d="M6 41c3-3 5 1 8-1s4-4 7-2 5 2 8 1" />
      </svg>
    ),
  },
  {
    id: 'certificates',
    href: '/certificates',
    admin: true,
    title: 'toolCertificates',
    desc: 'toolCertificatesDesc',
    tint: 'bg-emerald-400/15 text-emerald-300',
    icon: (
        <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
          {/* a certificate with a ribbon */}
          <rect x="5" y="8" width="38" height="26" rx="2.5" />
          <path d="M12 16h18M12 22h12" />
          <circle cx="34" cy="31" r="5" />
          <path d="M31 35l-2 8 5-3 5 3-2-8" />
        </svg>
    ),
  },
  {
    id: 'class-photo',
    href: '/class-photo',
    admin: true,
    title: 'toolClassPhoto',
    desc: 'toolClassPhotoDesc',
    tint: 'bg-sky-400/15 text-sky-300',
    icon: (
        <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
          {/* a group photo: three faces in a frame */}
          <rect x="4" y="9" width="40" height="30" rx="3" />
          <circle cx="15" cy="21" r="3.5" />
          <circle cx="24" cy="19" r="4" />
          <circle cx="33" cy="21" r="3.5" />
          <path d="M9 33c1-4 4-6 6-6s5 2 6 6M17 33c1-5 4-7 7-7s6 2 7 7M27 33c1-4 4-6 6-6s5 2 6 6" />
        </svg>
    ),
  },
  {
    id: 'payments',
    href: '/payments',
    title: 'toolPayments',
    desc: 'toolPaymentsDesc',
    tint: 'bg-mine/15 text-mine',
    icon: (
      <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
        {/* a credit card */}
        <rect x="5" y="11" width="38" height="26" rx="4" />
        <path d="M5 19h38M11 30h8M25 30h4" />
      </svg>
    ),
  },
  {
    id: 'agreement',
    href: '/agreement',
    title: 'toolAgreement',
    desc: 'toolAgreementDesc',
    tint: 'bg-brand/15 text-brand',
    icon: (
      <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden {...stroke}>
        {/* a page with a signature */}
        <path d="M12 5h18l8 8v30H12z" />
        <path d="M30 5v8h8" />
        <path d="M17 18h14M17 24h14M17 30h8" />
        <path d="M16 38c2-2 3 1 5-1s3-3 5-1 3 1 5 0" />
      </svg>
    ),
  },
];

function CardBody({ tool }: { tool: Tool }) {
  const { t } = useI18n();
  return (
    <>
      <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${tool.tint}`}>{tool.icon}</span>
      <span className="text-heading block text-xl font-bold leading-tight">{t(tool.title)}</span>
      <span className="block text-[0.95rem] leading-snug text-dim">{t(tool.desc)}</span>
    </>
  );
}

const cardClass = 'card group relative flex min-h-44 flex-col gap-3 p-4 sm:p-5';

export default function Home() {
  const { t, lang } = useI18n();
  const config = useConfig();
  const { userId } = useAuth();
  const tools = TOOLS.filter((tool) => !tool.admin || config?.admin);
  const defaults = tools.map((tool) => tool.id);
  const [saved, setSaved] = useState<string[] | null>(null);
  const [arranging, setArranging] = useState(false);
  const [dragging, setDragging] = useState<string | null>(null);

  // the order this user chose, on this device
  useEffect(() => {
    if (!userId) return;
    try {
      setSaved(JSON.parse(localStorage.getItem(toolOrderKey(userId)) || 'null'));
    } catch {
      setSaved(null);
    }
  }, [userId]);
  const order = orderTools(defaults, saved);
  const byId = new Map(tools.map((tool) => [tool.id, tool]));

  function save(next: string[] | null) {
    setSaved(next);
    if (!userId) return;
    try {
      if (next) localStorage.setItem(toolOrderKey(userId), JSON.stringify(next));
      else localStorage.removeItem(toolOrderKey(userId));
    } catch {}
  }

  /** While dragging: the card under the finger (or mouse) makes room, and the dragged card takes its place. */
  function dragOver(x: number, y: number) {
    if (!dragging) return;
    const under = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-tool]')?.dataset.tool;
    if (under && under !== dragging) setSaved(moveTool(order, dragging, under));
  }

  // follow the pointer on the whole window: the dragged card moves in the page as it goes
  const latest = useRef({ dragOver, save, order });
  latest.current = { dragOver, save, order };
  useEffect(() => {
    if (!dragging) return;
    const move = (e: PointerEvent) => latest.current.dragOver(e.clientX, e.clientY);
    const up = () => {
      setDragging(null);
      latest.current.save(latest.current.order);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [dragging]);

  // earlier = towards where reading starts: right in Hebrew
  const step = (id: string, by: -1 | 1) => {
    const i = order.indexOf(id);
    const j = i + by;
    if (j < 0 || j >= order.length) return;
    save(moveTool(order, id, order[j]));
  };
  const rtl = lang === 'he';

  return (
    <>
      <TopBar title={t('appName')} logo />
      <Page>
        <div className="flex items-center justify-between gap-3 pt-2">
          <p className="text-xl text-dim">{arranging ? t('arrangeHint') : t('chooseTool')}</p>
          <button className={`btn btn-sm shrink-0 ${arranging ? 'btn-primary' : ''}`} aria-pressed={arranging} onClick={() => setArranging(!arranging)}>
            {arranging ? t('arrangeDone') : <>↕ {t('arrange')}</>}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          {order.map((id) => {
            const tool = byId.get(id)!;
            if (!arranging)
              return (
                <Link
                  key={id}
                  href={tool.href}
                  data-tool={id}
                  {...(tool.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  className={`${cardClass} transition-colors hover:border-ink/30 active:bg-card2`}
                >
                  <CardBody tool={tool} />
                </Link>
              );
            const i = order.indexOf(id);
            return (
              <div
                key={id}
                data-tool={id}
                className={`${cardClass} cursor-grab touch-none select-none border-2 border-dashed transition-transform ${dragging === id ? 'z-10 scale-[1.04] cursor-grabbing border-brand shadow-xl shadow-black/20' : 'border-ink/25'}`}
                onPointerDown={(e) => {
                  if ((e.target as HTMLElement).closest('button')) return;
                  setDragging(id);
                }}
              >
                <span className="absolute end-3 top-3 text-xl text-dim" aria-hidden>
                  ⠿
                </span>
                <CardBody tool={tool} />
                <div className="mt-auto flex gap-2">
                  <button className="btn btn-sm flex-1 px-0" aria-label={`${t(tool.title)}: ${t('arrangeEarlier')}`} disabled={i === 0} onClick={() => step(id, -1)}>
                    {rtl ? '→' : '←'}
                  </button>
                  <button className="btn btn-sm flex-1 px-0" aria-label={`${t(tool.title)}: ${t('arrangeLater')}`} disabled={i === order.length - 1} onClick={() => step(id, 1)}>
                    {rtl ? '←' : '→'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        {arranging && saved && (
          <button className="btn btn-sm self-start" onClick={() => save(null)}>
            {t('arrangeReset')}
          </button>
        )}
        {config?.admin && !arranging && (
          <Link href="/admin" className="btn mt-4 self-start">
            ⚙ {t('admin')}
          </Link>
        )}
      </Page>
    </>
  );
}
