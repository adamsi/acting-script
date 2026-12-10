'use client';
import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Page, TopBar } from '@/components/ui';

/** What can be paid for at the studio, each with its secure SUMIT payment page. */
const ITEMS: { title: string; note?: string; href: string }[] = [
  { title: 'המאסטרקלאס', href: 'https://pay.sumit.co.il/j66zmx/kqahba/' },
  { title: 'קבוצות התרגול', href: 'https://pay.sumit.co.il/j66zmx/kpduvr/' },
  { title: 'קבוצת המבוא לשיטת צ׳בק', href: 'https://pay.sumit.co.il/j66zmx/kr7mx6/' },
  { title: 'שיעור פרטי', href: 'https://pay.sumit.co.il/j66zmx/q5ov1s/q5ov1t/payment/' },
  { title: 'סדנת תסריטאות', href: 'https://pay.sumit.co.il/j66zmx/13ihw9w/' },
  { title: 'שכירות סטודיו', note: 'לפי שעה', href: 'https://pay.sumit.co.il/j66zmx/rwju15/looaht/payment/' },
];

const BANK: { label: string; value: string }[] = [
  { label: 'בנק', value: 'הבינלאומי (31)' },
  { label: 'סניף', value: 'חדרה (027)' },
  { label: 'מספר חשבון', value: '321465' },
  { label: 'על שם', value: 'שחר רוזן' },
];

const WHATSAPP = '972528887189';
const WHATSAPP_SHOWN = '052-8887189';
const WHATSAPP_TEXT = 'שלום שחר, מצרף/ת אישור העברה בנקאית. כתובת המייל שלי לחשבונית: ';

function CopyButton({ value }: { value: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-sm"
      onClick={() => {
        void navigator.clipboard?.writeText(value).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        });
      }}
    >
      {done ? 'הועתק ✓' : 'העתקה'}
    </button>
  );
}

export default function PaymentsPage() {
  const { t } = useI18n();
  return (
    <>
      <TopBar title={t('toolPayments')} back="/" />
      <Page>
        <div className="flex flex-col items-center gap-3 pt-1 text-center" dir="rtl" lang="he">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-wide.jpg" alt="צ׳בק" width={360} height={235} className="h-20 w-auto rounded-xl shadow-lg shadow-black/20" />
          <h2 className="text-brand text-2xl font-bold">תשלומים</h2>
          <p className="text-dim">בחרו את מה שתרצו לשלם עליו. התשלום מתבצע בעמוד מאובטח בכרטיס אשראי.</p>
        </div>

        <ul className="flex flex-col gap-3" dir="rtl" lang="he">
          {ITEMS.map((item) => (
            <li key={item.title}>
              <a
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="card flex min-h-16 items-center justify-between gap-3 p-4 transition hover:border-brand"
              >
                <span className="flex flex-col">
                  <span className="text-lg font-bold">{item.title}</span>
                  {item.note && <span className="text-dim text-sm">{item.note}</span>}
                </span>
                <span className="btn btn-primary btn-sm shrink-0">לתשלום</span>
              </a>
            </li>
          ))}
        </ul>

        <section className="card flex flex-col gap-3 p-5" dir="rtl" lang="he">
          <h3 className="text-brand text-xl font-bold">העברה בנקאית</h3>
          <dl className="flex flex-col gap-2">
            {BANK.map((b) => (
              <div key={b.label} className="flex items-center justify-between gap-3 border-b border-line pb-2 last:border-0">
                <dt className="text-dim">{b.label}</dt>
                <dd className="flex items-center gap-2 font-semibold">
                  <span dir="auto">{b.value}</span>
                  {b.label === 'מספר חשבון' && <CopyButton value={b.value} />}
                </dd>
              </div>
            ))}
          </dl>
          <p className="rounded-xl bg-brand/10 p-3 leading-relaxed">
            לאחר ההעברה, שלחו בווטסאפ את אישור ההעברה ואת כתובת המייל שלכם לצורך הוצאת חשבונית, למספר{' '}
            <span dir="ltr" className="font-bold">{WHATSAPP_SHOWN}</span>.
          </p>
          <a
            href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(WHATSAPP_TEXT)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary"
          >
            שליחת אישור העברה בווטסאפ
          </a>
        </section>
      </Page>
    </>
  );
}
