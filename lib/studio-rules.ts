/**
 * The studio's rules, as written by the studio: signed when entering the studio (/studio) and shown above
 * the rehearsal diary. A string is a paragraph; a list of strings is a numbered list.
 */
export const STUDIO_RULES: (string | string[])[] = [
  'אני מצהיר שעצם שליחת ההודעה לשחר רוזן שוות ערך לחתימה על המסמך על כל סעיפיו.',
  'אני אחראי/ת לניקיון ולסדר בסטודיו בתום החזרה.',
  'אני אחראי/ת לכל נזק שיגרם לי או לציוד, לרכוש או נזק כספי שיגרם בעיקבות השימוש שלי בסטודיו.',
  'חל איסור להכניס אנשים, שאינם חברי/חברות הקבוצה בפועל, לסטודיו בלי אישור מפורש משחר. במידה ויש אישור כזה על האיש/ה לשלוח טופס לקיחת אחריות לפני שהם/ן נכנסים/ות לסטודיו והאחריות לכך היא על חבר/ת הקבוצה.',
  'חל איסור להחנות אופניים או קורקינטים לסטודיו.',
  'אני אחראי/ת להשאיר:',
  [
    'סטודיו מסודר.',
    'כיור נקי.',
    'חשמל ומזגן כבויים.',
    'לנעול ולוודא את נעילת המקום וכל המנעולים הרלוונטים - שלושת דלתות סטודיו, דלת שירותים, נעילת כספת המפתח.',
    'בסיום אשלח תמונות של: השירותים מזווית עליונה כדי לראות שהשירותים והריצפה נקיים, של הסטודיו מסודר והכיור נקי.',
  ],
  'במידה ובעיקבות רשלנות שלי ייגנב ציוד או ייגרם נזק לסטודיו אשלם מיידית את עלות תיקון הנזק וכל עלות נלווית שנגרמה בעתיו.',
  'במידה ולא אקפיד על קיום הכללים אשלם סך של 100 ש"ח לשעה בתוספת מע"מ על כל שעת חזרות שעשיתי בסטודיו ולא אוכל לקבוע יותר חזרות בסטודיו עד להודעה החדשה.',
];

/** The rules as one text, kept with every signature so it is known what was signed. */
export const studioRulesText = () =>
  STUDIO_RULES.map((p) => (typeof p === 'string' ? p : p.map((item, i) => `${i + 1}. ${item}`).join('\n'))).join('\n');

/** What has to be done before leaving the studio: the locking checklist. */
export const LOCK_CHECKLIST = [
  { id: 'doors', text: 'נעלתי את שלוש דלתות הסטודיו' },
  { id: 'ac', text: 'כיביתי את המזגן' },
  { id: 'photos', text: 'צילמתי את השירותים, הכיור והסטודיו ושלחתי את התמונות בווטסאפ' },
  { id: 'key', text: 'החזרתי את המפתח ושיניתי את הקוד' },
] as const;
export type LockItem = (typeof LOCK_CHECKLIST)[number]['id'];

export { israeliId } from './israeli-id';
