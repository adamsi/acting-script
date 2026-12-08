'use client';
import { useState, type ReactNode } from 'react';
import { ADLER_ACTIONS, ADLER_GROUPS, makeGame, type Round } from '@/lib/actions-game';
import { useI18n } from '@/lib/i18n';
import { Page, TopBar } from '@/components/ui';

const PICK = 3;

/**
 * In Chubbuck pink: the names of the methods (צ׳בק, צ׳בקי, אדלר; Chubbuck, Adler), the key words "שינוי" and
 * "פרטנר" (with their prefixes: לשינוי, הפרטנר) and anything in quotes.
 */
function Pink({ children }: { children: string }) {
  const parts = children.split(/("[^"]*"|סטלה אדלר|אדלר|צ['׳]בקי?|[א-ת]*(?:שינוי|פרטנר)[א-ת]*|Stella Adler|Adler|Chubbuck|partner)/g);
  return <>{parts.map((part, i) => (i % 2 ? <span key={i} className="text-brand font-semibold">{part}</span> : part))}</>;
}

/** The game's explanation, as the studio wrote it. */
const EXPLANATION: string[] = [
  'לפניכם משחק התאמות בין "פעולות" שמנוסחות בצורה המיושנת של סטלה אדלר, ששמה את הפוקוס על מה שהשחקן עושה, לבין ניסוח פעולות צ׳בקי, שמעביר את הפוקוס לשינוי שהשחקנית פועלת להשיג אצל הפרטנר.',
  'בשיטת צ׳בק, ניסוח "הפעולה" בפורמט "לגרום לך להרגיש / להבין / לעשות / להגיד משהו" בא להבטיח שכשחקן תהיה עסוק בפרטנר ולא רק בעצמך.',
];

function Explanation({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-4 pt-2 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-wide.jpg" alt="צ׳בק" width={360} height={235} className="h-24 w-auto rounded-xl shadow-lg shadow-black/20" />
        <h2 className="text-brand flex flex-col gap-1 text-3xl font-bold leading-tight">
          משחק הפעולות
          <span className="text-xl">אדלר ← צ׳בק</span>
        </h2>
      </div>
      <div className="card flex flex-col gap-4 p-5 text-lg leading-relaxed" dir="rtl" lang="he">
        {EXPLANATION.map((p) => (
          <p key={p}>
            <Pink>{p}</Pink>
          </p>
        ))}
        <h3 className="text-brand mt-1 text-xl font-bold">במשחק בפועל</h3>
        <p>
          <Pink>מכניסים את הפעולות בצורה &quot;דיבורית&quot; ופשוטה בדיאלוג הפנימי.</Pink>
        </p>
        <p className="rounded-xl border-s-4 border-brand bg-brand/10 p-4">
          בזמן המשחק בפועל, <span className="text-brand font-semibold">&quot;לגרום לך לחבק אותי&quot;</span> יתורגם ל<span className="text-brand font-semibold">&quot;תחבק אותי&quot;</span> או ל<span className="text-brand font-semibold">&quot;לא תחבק אותי?&quot;</span>
        </p>
        <p className="text-brand text-center text-2xl font-bold">תהנו!</p>
      </div>
      <div className="card flex flex-col gap-2 p-5 text-lg leading-relaxed">
        <h3 className="text-brand text-xl font-bold">{t('gameHow')}</h3>
        <p>
          <Pink>{t('gameIntro1')}</Pink>
        </p>
        <p>
          <Pink>{t('gameIntro2')}</Pink>
        </p>
        <p className="text-dim">{t('gameIntro3')}</p>
      </div>
      {children}
    </div>
  );
}

/** The look of one answer: chosen or not, and once checked, right or wrong. */
function optionClass(chosen: boolean, checked: boolean, correct: boolean): string {
  if (!checked) return chosen ? 'border-mine bg-mine/15 font-semibold' : 'border-line bg-card hover:border-ink/30';
  if (correct) return `border-emerald-400 bg-emerald-400/15 text-emerald-300 ${chosen ? 'font-bold' : ''}`;
  return chosen ? 'border-red-400 bg-red-400/10 text-red-300 line-through' : 'border-line bg-card opacity-60';
}

/**
 * Stella Adler → Chubbuck: an Adler action is shown, and the player picks the three Chubbuck actions
 * ("לגרום לך ל...") out of six that match it.
 */
export default function ActionsGame() {
  const { t } = useI18n();
  const [rounds, setRounds] = useState<Round[] | null>(null);
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState(0);

  function start(count: number) {
    setRounds(makeGame(count));
    setIndex(0);
    setChosen([]);
    setChecked(false);
    setScore(0);
  }

  const title = t('toolActionsGame');

  if (!rounds)
    return (
      <>
        <TopBar title={title} back="/" />
        <Page>
          <Explanation>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button className="btn btn-primary flex-1" onClick={() => start(10)}>
              {t('gameShort')}
            </button>
            <button className="btn flex-1" onClick={() => start(ADLER_ACTIONS.length)}>
              {t('gameAll').replace('{n}', String(ADLER_ACTIONS.length))}
            </button>
          </div>
          </Explanation>
        </Page>
      </>
    );

  const max = rounds.length * PICK;
  if (index >= rounds.length) {
    const pct = Math.round((score / max) * 100);
    return (
      <>
        <TopBar title={title} back="/" />
        <Page>
          <div className="card flex flex-col items-center gap-3 p-8 text-center">
            <p className="text-dim">{t('gameDone')}</p>
            <p className="text-5xl font-bold tabular-nums text-mine" dir="ltr">
              {score} / {max}
            </p>
            <p className="text-xl font-semibold">{t(pct >= 85 ? 'gameGreat' : pct >= 60 ? 'gameGood' : 'gameKeepGoing')}</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button className="btn btn-primary flex-1" onClick={() => start(rounds.length)}>
              {t('gameAgain')}
            </button>
            <button className="btn flex-1" onClick={() => setRounds(null)}>
              {t('gameMenu')}
            </button>
          </div>
        </Page>
      </>
    );
  }

  const round = rounds[index];
  const group = ADLER_GROUPS[round.action.group];
  const right = round.options.filter((o, i) => o.correct && chosen.includes(i)).length;

  function toggle(i: number) {
    if (checked) return;
    setChosen((c) => (c.includes(i) ? c.filter((x) => x !== i) : c.length < PICK ? [...c, i] : c));
  }

  function check() {
    setChecked(true);
    setScore((s) => s + right);
  }

  function next() {
    setIndex(index + 1);
    setChosen([]);
    setChecked(false);
  }

  return (
    <>
      <TopBar title={title} back="/" />
      <Page>
        <div className="flex items-center justify-between gap-3 text-dim">
          <span>
            {t('gameRound')} <span className="tabular-nums">{index + 1}</span> / <span className="tabular-nums">{rounds.length}</span>
          </span>
          <span>
            {t('gameScore')}: <span className="font-bold tabular-nums text-mine">{score}</span>
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-card2" aria-hidden>
          <div className="h-full rounded-full bg-mine transition-[width] duration-300" style={{ width: `${(index / rounds.length) * 100}%` }} />
        </div>

        <div className="card flex flex-col gap-2 p-5">
          <span className="text-sm font-semibold text-dim">
            {t('gameAdler')} · {group.title}
          </span>
          <h2 className="text-heading text-3xl font-bold leading-snug">{round.action.name}</h2>
          <p className="text-lg leading-relaxed text-ink/85">{round.action.desc}</p>
        </div>

        <p className="text-lg font-semibold">{t('gamePick')}</p>
        <div className="grid gap-2.5 sm:grid-cols-2" role="group" aria-label={t('gamePick')}>
          {round.options.map((o, i) => {
            const on = chosen.includes(i);
            return (
              <button
                key={o.text}
                type="button"
                aria-pressed={on}
                // not `disabled`: a disabled button is dimmed, and the checked answers must stay clear
                aria-disabled={checked || (!on && chosen.length >= PICK)}
                onClick={() => toggle(i)}
                className={`flex min-h-14 items-center gap-3 rounded-2xl border-2 px-4 py-3 text-start text-lg transition-colors aria-disabled:cursor-default ${optionClass(on, checked, o.correct)}`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 text-sm font-bold ${on ? 'border-current' : 'border-line'}`}
                  aria-hidden
                >
                  {checked ? (o.correct ? '✓' : on ? '✗' : '') : on ? '✓' : ''}
                </span>
                <span className="min-w-0 flex-1">{o.text}</span>
              </button>
            );
          })}
        </div>

        {checked ? (
          <>
            <p className="text-xl font-semibold" role="status">
              {right === PICK ? t('gameAllRight') : t('gameSomeRight').replace('{n}', String(right))}
            </p>
            <button className="btn btn-primary" onClick={next}>
              {index + 1 < rounds.length ? t('gameNext') : t('gameFinish')}
            </button>
          </>
        ) : (
          <button className="btn btn-primary" disabled={chosen.length < PICK} onClick={check}>
            {chosen.length < PICK ? t('gameChooseMore').replace('{n}', String(PICK - chosen.length)) : t('gameCheck')}
          </button>
        )}
      </Page>
    </>
  );
}
