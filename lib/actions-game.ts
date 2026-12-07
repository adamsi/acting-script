/**
 * The actions matching game: an action from Stella Adler's list of actions directed at a partner, and the
 * Chubbuck actions that match it, written "לגרום לך ל...". Each round shows the Adler action with three of
 * its Chubbuck actions and three taken from actions of other groups (never from a group close to it).
 */

export interface AdlerGroup {
  title: string;
  desc: string;
}

export interface AdlerAction {
  /** the Adler action, as on the list */
  name: string;
  /** what it does to the partner, as on the list */
  desc: string;
  group: number;
  /** the matching Chubbuck actions */
  chubbuck: [string, string, string];
}

export const ADLER_GROUPS: AdlerGroup[] = [
  { title: 'משיכה, קרבה והשפעה רכה', desc: 'פעולות שמטרתן לקרב את הפרטנר, לרכך אותו או לרתום אותו אליך' },
  { title: 'שכנוע, מניפולציה והובלה', desc: 'פעולות שמטרתן לשנות את דעתו של הפרטנר או לגרום לו לפעול בדרך מסוימת' },
  { title: 'עימות, תקיפה והצבת גבול', desc: 'פעולות שמטרתן להדוף את הפרטנר, להכניע אותו או לערער את עמדתו' },
  { title: 'חקירה, חשיפה ובדיקה', desc: 'פעולות שמטרתן להוציא מהפרטנר מידע או לבחון את אמינותו' },
  { title: 'כניעה, פיוס ובקשת חסד', desc: 'פעולות שבהן השחקן מוותר על כוחו מול הפרטנר כדי להשיג מטרה' },
];

export const ADLER_ACTIONS: AdlerAction[] = [
  // 1. משיכה, קרבה והשפעה רכה
  { group: 0, name: 'לפתות / להקסים', desc: 'לעורר בפרטנר משיכה, סקרנות או רצון להיות איתך.', chubbuck: ['לגרום לך לנשק אותי', 'לגרום לך לחשוק בי', 'לגרום לך להיות מוקסם ממני'] },
  { group: 0, name: 'לפייס / להרגיע', desc: 'להוריד את מפלס הכעס, החרדה או ההתנגדות של האחר.', chubbuck: ['לגרום לך להירגע', 'לגרום לך להרגיש בטוח לידי', 'לגרום לך להניח לכעס'] },
  { group: 0, name: 'לנחם / לעודד', desc: 'להעניק לפרטנר כוח, תקווה או הקלה מכאב.', chubbuck: ['לגרום לך להאמין בעצמך', 'לגרום לך להפסיק לבכות', 'לגרום לך לראות שיש תקווה'] },
  { group: 0, name: 'להחמיא / לרומם', desc: 'להגדיל את ערכו של האחר בעיני עצמו כדי לפתוח אותו.', chubbuck: ['לגרום לך להרגיש מיוחד', 'לגרום לך להסמיק', 'לגרום לך להיות גאה בעצמך'] },
  { group: 0, name: 'לשתף סוד / להתוודות', desc: 'ליצור אינטימיות וברית דרך חשיפה אישית.', chubbuck: ['לגרום לך להרגיש קרוב אליי', 'לגרום לך לשמור את הסוד שלי', 'לגרום לך לגלות לי סוד בחזרה'] },
  { group: 0, name: 'להצחיק / לשעשע', desc: 'לשבור קרח, להסיח דעת או לייצר קרבה קלילה.', chubbuck: ['לגרום לך לצחוק', 'לגרום לך לחייך', 'לגרום לך להשתחרר'] },
  { group: 0, name: 'לבקש עזרה / להישען', desc: 'להזמין את הפרטנר לקחת אחריות ולהגן עליך.', chubbuck: ['לגרום לך להציל אותי', 'לגרום לך לקחת אחריות עליי', 'לגרום לך לחבק אותי'] },

  // 2. שכנוע, מניפולציה והובלה
  { group: 1, name: 'לשכנע / להוכיח', desc: 'להציג טיעונים או עובדות כדי לשנות את עמדת האחר.', chubbuck: ['לגרום לך להסכים איתי', 'לגרום לך להודות שאני צודק', 'לגרום לך לשנות את דעתך'] },
  { group: 1, name: 'להדריך / ללמד', desc: 'להראות לפרטנר איך לראות או לעשות משהו נכון.', chubbuck: ['לגרום לך להבין', 'לגרום לך לעשות את זה נכון', 'לגרום לך לראות את מה שאני רואה'] },
  { group: 1, name: 'להזהיר / להתריע', desc: 'להציב בפני האחר סכנה או השלכה של מעשיו.', chubbuck: ['לגרום לך לעצור', 'לגרום לך לחשוב פעמיים', 'לגרום לך להיזהר'] },
  { group: 1, name: 'להסיח את הדעת', desc: 'להרחיק את תשומת הלב של הפרטנר מנושא מסוכן או רגיש.', chubbuck: ['לגרום לך להסתכל לכיוון אחר', 'לגרום לך לשכוח את השאלה', 'לגרום לך לעבור נושא'] },
  { group: 1, name: 'להטעות / לבלבל', desc: 'לערער את הוודאות של הפרטנר כדי להרוויח זמן או יתרון.', chubbuck: ['לגרום לך לפקפק במה שראית', 'לגרום לך להאמין לשקר שלי', 'לגרום לך לאבד את הכיוון'] },
  { group: 1, name: 'להציב אולטימטום', desc: 'לדחוק את הפרטנר לבחירה מיידית וחד-משמעית.', chubbuck: ['לגרום לך להחליט עכשיו', 'לגרום לך לבחור בי או ללכת', 'לגרום לך להבין שזו ההזדמנות האחרונה'] },
  { group: 1, name: 'לגרות סקרנות / לפתות לגלות', desc: 'לשתול רמז שיגרום לפרטנר לרדוף אחריך.', chubbuck: ['לגרום לך לרדוף אחריי', 'לגרום לך לשאול עוד', 'לגרום לך לרצות לדעת את הסוף'] },

  // 3. עימות, תקיפה והצבת גבול
  { group: 2, name: 'להאשים / לגנות', desc: 'להטיל על הפרטנר אחריות למעשה פסול.', chubbuck: ['לגרום לך להרגיש אשם', 'לגרום לך להצטדק', 'לגרום לך להתבייש במה שעשית'] },
  { group: 2, name: 'להתגרות / לאתגר', desc: 'לדחוף את הפרטנר לעימות או למבחן אומץ.', chubbuck: ['לגרום לך לקום ולהילחם', 'לגרום לך לקבל את האתגר', 'לגרום לך לאבד את העשתונות'] },
  { group: 2, name: 'להשפיל / להקטין', desc: 'לפגוע בביטחון העצמי או במעמד של הפרטנר.', chubbuck: ['לגרום לך להרגיש קטן', 'לגרום לך להשפיל מבט', 'לגרום לך להרגיש שאתה לא שווה כלום'] },
  { group: 2, name: 'להפחיד / לאיים', desc: 'לייצר אצל האחר חשש מתוצאה כואבת.', chubbuck: ['לגרום לך לפחד ממני', 'לגרום לך לסגת', 'לגרום לך לרעוד'] },
  { group: 2, name: 'לדחות / להרחיק', desc: 'לחסום גישה פיזית או רגשית ולנתק מגע.', chubbuck: ['לגרום לך ללכת', 'לגרום לך להפסיק לנסות להתקרב', 'לגרום לך לעזוב אותי בשקט'] },
  { group: 2, name: 'להשתיק / לבטל', desc: 'למנוע מהפרטנר להשמיע את קולו או לטעון את טענתו.', chubbuck: ['לגרום לך לשתוק', 'לגרום לך לסתום את הפה', 'לגרום לך להרגיש שאין לך מה להגיד'] },
  { group: 2, name: 'לעקוץ / ללעוג', desc: 'לחשוף חולשה של הפרטנר דרך אירוניה או זלזול.', chubbuck: ['לגרום לך להיעלב', 'לגרום לך להרגיש מגוחך', 'לגרום לך לראות כמה אתה פתטי'] },

  // 4. חקירה, חשיפה ובדיקה
  { group: 3, name: 'לחקור / לתשאל', desc: 'לדלות פרטים שהפרטנר מנסה להסתיר.', chubbuck: ['לגרום לך לספר לי הכל', 'לגרום לך לתת לי פרטים', 'לגרום לך להסגיר את עצמך'] },
  { group: 3, name: 'לבחון / למדוד', desc: 'לבדוק איך הפרטנר מגיב תחת לחץ או פיתוי.', chubbuck: ['לגרום לך להראות לי מי אתה באמת', 'לגרום לך לעמוד במבחן', 'לגרום לך להוכיח שאפשר לסמוך עליך'] },
  { group: 3, name: 'לחשוף / להוריד מסכה', desc: 'לאלץ את הפרטנר להודות באמת שהוא מסתיר.', chubbuck: ['לגרום לך להודות באמת', 'לגרום לך להפסיק להעמיד פנים', 'לגרום לך להוריד את המסכה'] },
  { group: 3, name: 'לאמת / לעמת עם עובדות', desc: 'להציב מול הפרטנר סתירה בדבריו או בהתנהגותו.', chubbuck: ['לגרום לך להסביר את הסתירה', 'לגרום לך להודות ששיקרת', 'לגרום לך להתמודד עם העובדות'] },

  // 5. כניעה, פיוס ובקשת חסד
  { group: 4, name: 'להתחנן / להפציר', desc: 'לפנות לחמלה או לרחמים של האחר.', chubbuck: ['לגרום לך לרחם עליי', 'לגרום לך לתת לי עוד הזדמנות', 'לגרום לך להישאר'] },
  { group: 4, name: 'להתנצל / לבקש מחילה', desc: 'לקחת אחריות כדי לשקם את הקשר.', chubbuck: ['לגרום לך לסלוח לי', 'לגרום לך לחזור אליי', 'לגרום לך להאמין שהשתניתי'] },
  { group: 4, name: 'להיכנע / לוותר', desc: 'להניח את הנשק ולתת לפרטנר להוביל.', chubbuck: ['לגרום לך להפסיק להילחם בי', 'לגרום לך לקחת את ההובלה', 'לגרום לך לרדת ממני'] },
  { group: 4, name: 'לרצות / להשביע רצון', desc: 'להתאים את עצמך לציפיות של הפרטנר כדי לזכות באישורו.', chubbuck: ['לגרום לך להיות מרוצה ממני', 'לגרום לך לאשר אותי', 'לגרום לך לאהוב אותי'] },
];

/**
 * Groups whose actions are close enough that one's Chubbuck action could also fit the other's
 * (drawing near vs. asking for mercy; warning vs. threatening): no wrong answers are taken across them.
 */
const CLOSE_GROUPS: [number, number][] = [
  [0, 4],
  [1, 2],
];
const close = (a: number, b: number) => a === b || CLOSE_GROUPS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

export interface Option {
  text: string;
  correct: boolean;
}

export interface Round {
  action: AdlerAction;
  options: Option[];
}

function shuffle<T>(list: T[], random: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** One round: the action's three Chubbuck actions and three from far groups, from three different actions, shuffled. */
export function makeRound(action: AdlerAction, random: () => number = Math.random): Round {
  const others = shuffle(
    ADLER_ACTIONS.filter((a) => !close(a.group, action.group)),
    random
  ).slice(0, 3);
  const wrong = others.map((a) => a.chubbuck[Math.floor(random() * 3)]);
  return {
    action,
    options: shuffle([...action.chubbuck.map((text) => ({ text, correct: true })), ...wrong.map((text) => ({ text, correct: false }))], random),
  };
}

/** A game: `count` different actions, in a random order. */
export function makeGame(count: number, random: () => number = Math.random): Round[] {
  return shuffle(ADLER_ACTIONS, random)
    .slice(0, Math.min(count, ADLER_ACTIONS.length))
    .map((a) => makeRound(a, random));
}
