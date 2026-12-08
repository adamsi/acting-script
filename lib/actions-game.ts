/**
 * The actions matching game: an action from Stella Adler's list of actions directed at a partner, and the
 * Chubbuck actions that match it (a round shows three of them). Each is something the partner does ("לגרום לך לחייך"), feels ("לגרום לך
 * לפחד", "לגרום לך להרגיש..."), understands ("לגרום לך להבין...") or says ("לגרום לך להגיד..."). Each round shows the Adler action with three of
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
  /** the matching Chubbuck actions (three or more; a round shows three of them). The same one may match actions of different groups. */
  chubbuck: string[];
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
  { group: 0, name: 'לפתות / להקסים', desc: 'לעורר בפרטנר משיכה, סקרנות או רצון להיות איתך.', chubbuck: ['לגרום לך לנשק אותי', 'לגרום לך לחשוק בי', 'לגרום לך להיות מוקסם ממני', 'לגרום לך לגעת בי', 'לגרום לך לעשות לי עיסוי', 'לגרום לך לרקוד איתי', 'לגרום לך להרגיש יפה'] },
  { group: 0, name: 'לפייס / להרגיע', desc: 'להוריד את מפלס הכעס, החרדה או ההתנגדות של האחר.', chubbuck: ['לגרום לך לנשום לאט', 'לגרום לך להרגיש בטוח לידי', 'לגרום לך להבין שאין לך ממה לפחד', 'לגרום לך לחבק אותי'] },
  { group: 0, name: 'לנחם / לעודד', desc: 'להעניק לפרטנר כוח, תקווה או הקלה מכאב.', chubbuck: ['לגרום לך להפסיק לבכות', 'לגרום לך להרגיש שאתה לא לבד', 'לגרום לך להבין שיהיה בסדר', 'לגרום לך להאמין בעצמך', 'לגרום לך להיות עם תקווה'] },
  { group: 0, name: 'להחמיא / לרומם', desc: 'להגדיל את ערכו של האחר בעיני עצמו כדי לפתוח אותו.', chubbuck: ['לגרום לך להסמיק', 'לגרום לך להרגיש מיוחד', 'לגרום לך להגיד תודה', 'לגרום לך להרגיש יפה', 'לגרום לך להרגיש חכם', 'לגרום לך להאמין בעצמך'] },
  { group: 0, name: 'לשתף סוד / להתוודות', desc: 'ליצור אינטימיות וברית דרך חשיפה אישית.', chubbuck: ['לגרום לך להתקרב אליי', 'לגרום לך להרגיש שאני סומך רק עליך', 'לגרום לך להגיד לי סוד בחזרה'] },
  { group: 0, name: 'להצחיק / לשעשע', desc: 'לשבור קרח, להסיח דעת או לייצר קרבה קלילה.', chubbuck: ['לגרום לך לצחוק', 'לגרום לך לחייך', 'לגרום לך להרגיש קליל', 'לגרום לך לשיר', 'לגרום לך לרקוד'] },
  { group: 0, name: 'לבקש עזרה / להישען', desc: 'להזמין את הפרטנר לקחת אחריות ולהגן עליך.', chubbuck: ['לגרום לך לחבק אותי', 'לגרום לך להגיד "אני כאן בשבילך"', 'לגרום לך להרגיש שאתה חייב להגן עליי', 'לגרום לך לעשות לי עיסוי', 'לגרום לך לגעת בי'] },

  // 2. שכנוע, מניפולציה והובלה
  { group: 1, name: 'לשכנע / להוכיח', desc: 'להציג טיעונים או עובדות כדי לשנות את עמדת האחר.', chubbuck: ['לגרום לך להגיד "אתה צודק"', 'לגרום לך להבין שאין דרך אחרת', 'לגרום לך להנהן'] },
  { group: 1, name: 'להדריך / ללמד', desc: 'להראות לפרטנר איך לראות או לעשות משהו נכון.', chubbuck: ['לגרום לך להבין איך זה עובד', 'לגרום לך לנסות שוב', 'לגרום לך להגיד "עכשיו הבנתי"'] },
  { group: 1, name: 'להזהיר / להתריע', desc: 'להציב בפני האחר סכנה או השלכה של מעשיו.', chubbuck: ['לגרום לך לעצור', 'לגרום לך להבין שאתה בסכנה', 'לגרום לך להגיד "בסדר, לא אעשה את זה"'] },
  { group: 1, name: 'להסיח את הדעת', desc: 'להרחיק את תשומת הלב של הפרטנר מנושא מסוכן או רגיש.', chubbuck: ['לגרום לך להסתובב', 'לגרום לך לשכוח מה שאלת', 'לגרום לך לדבר על משהו אחר'] },
  { group: 1, name: 'להטעות / לבלבל', desc: 'לערער את הוודאות של הפרטנר כדי להרוויח זמן או יתרון.', chubbuck: ['לגרום לך להבין שטעית', 'לגרום לך להגיד "אולי לא ראיתי טוב"', 'לגרום לך להרגיש מבולבל', 'לגרום לך להרגיש טיפש'] },
  { group: 1, name: 'להציב אולטימטום', desc: 'לדחוק את הפרטנר לבחירה מיידית וחד-משמעית.', chubbuck: ['לגרום לך להחליט עכשיו', 'לגרום לך להבין שזו ההזדמנות האחרונה', 'לגרום לך להגיד "כן" או ללכת'] },
  { group: 1, name: 'לגרות סקרנות / לפתות לגלות', desc: 'לשתול רמז שיגרום לפרטנר לרדוף אחריך.', chubbuck: ['לגרום לך לרדוף אחריי', 'לגרום לך לשאול "מה זאת אומרת?"', 'לגרום לך להרגיש שאתה חייב לדעת'] },

  // 3. עימות, תקיפה והצבת גבול
  { group: 2, name: 'להאשים / לגנות', desc: 'להטיל על הפרטנר אחריות למעשה פסול.', chubbuck: ['לגרום לך להרגיש אשם', 'לגרום לך להגיד סליחה', 'לגרום לך להבין מה עשית', 'לגרום לך להתנצל', 'לגרום לך להתבייש'] },
  { group: 2, name: 'להתגרות / לאתגר', desc: 'לדחוף את הפרטנר לעימות או למבחן אומץ.', chubbuck: ['לגרום לך להרביץ לי', 'לגרום לך לקום ולהילחם', 'לגרום לך להגיד "אני לא מפחד ממך"', 'לגרום לך לכעוס', 'לגרום לך להתעצבן', 'לגרום לך לשנוא אותי'] },
  { group: 2, name: 'להשפיל / להקטין', desc: 'לפגוע בביטחון העצמי או במעמד של הפרטנר.', chubbuck: ['לגרום לך להשפיל מבט', 'לגרום לך להרגיש קטן', 'לגרום לך להבין שאתה לא שווה כלום', 'לגרום לך להתבייש', 'לגרום לך להסמיק', 'לגרום לך להרגיש טיפש'] },
  { group: 2, name: 'להפחיד / לאיים', desc: 'לייצר אצל האחר חשש מתוצאה כואבת.', chubbuck: ['לגרום לך לרעוד מפחד', 'לגרום לך לפחד ממני', 'לגרום לך לסגת', 'לגרום לך להשפיל מבט'] },
  { group: 2, name: 'לדחות / להרחיק', desc: 'לחסום גישה פיזית או רגשית ולנתק מגע.', chubbuck: ['לגרום לך ללכת', 'לגרום לך להבין שאין לך סיכוי איתי', 'לגרום לך להפסיק להתקשר אליי', 'לגרום לך לשנוא אותי'] },
  { group: 2, name: 'להשתיק / לבטל', desc: 'למנוע מהפרטנר להשמיע את קולו או לטעון את טענתו.', chubbuck: ['לגרום לך לשתוק', 'לגרום לך להרגיש שאין לך מה להגיד', 'לגרום לך להבין שאף אחד לא מקשיב לך', 'לגרום לך להשפיל מבט'] },
  { group: 2, name: 'לעקוץ / ללעוג', desc: 'לחשוף חולשה של הפרטנר דרך אירוניה או זלזול.', chubbuck: ['לגרום לך להיעלב', 'לגרום לך להרגיש מגוחך', 'לגרום לך להגיד "זה לא מצחיק"', 'לגרום לך להסמיק', 'לגרום לך להתבייש', 'לגרום לך להרגיש טיפש', 'לגרום לך להתעצבן', 'לגרום לך לכעוס'] },

  // 4. חקירה, חשיפה ובדיקה
  { group: 3, name: 'לחקור / לתשאל', desc: 'לדלות פרטים שהפרטנר מנסה להסתיר.', chubbuck: ['לגרום לך להגיד לי איפה היית', 'לגרום לך להסגיר את עצמך', 'לגרום לך להבין שאין טעם להסתיר'] },
  { group: 3, name: 'לבחון / למדוד', desc: 'לבדוק איך הפרטנר מגיב תחת לחץ או פיתוי.', chubbuck: ['לגרום לך לעמוד במבחן', 'לגרום לך להראות לי מי אתה באמת', 'לגרום לך להוכיח שאפשר לסמוך עליך'] },
  { group: 3, name: 'לחשוף / להוריד מסכה', desc: 'לאלץ את הפרטנר להודות באמת שהוא מסתיר.', chubbuck: ['לגרום לך להגיד את האמת', 'לגרום לך להפסיק להעמיד פנים', 'לגרום לך להבין שאני יודע הכל'] },
  { group: 3, name: 'לאמת / לעמת עם עובדות', desc: 'להציב מול הפרטנר סתירה בדבריו או בהתנהגותו.', chubbuck: ['לגרום לך להסביר את הסתירה', 'לגרום לך להודות ששיקרת', 'לגרום לך להבין שתפסתי אותך', 'לגרום לך להתנצל'] },

  // 5. כניעה, פיוס ובקשת חסד
  { group: 4, name: 'להתחנן / להפציר', desc: 'לפנות לחמלה או לרחמים של האחר.', chubbuck: ['לגרום לך לרחם עליי', 'לגרום לך להישאר', 'לגרום לך להגיד "עוד הזדמנות אחת"'] },
  { group: 4, name: 'להתנצל / לבקש מחילה', desc: 'לקחת אחריות כדי לשקם את הקשר.', chubbuck: ['לגרום לך לסלוח לי', 'לגרום לך לחזור אליי', 'לגרום לך להבין שהשתניתי', 'לגרום לך לחבק אותי', 'לגרום לך להיות עם תקווה'] },
  { group: 4, name: 'להיכנע / לוותר', desc: 'להניח את הנשק ולתת לפרטנר להוביל.', chubbuck: ['לגרום לך להפסיק להילחם בי', 'לגרום לך להרגיש שניצחת', 'לגרום לך להבין שאני לא איום עליך'] },
  { group: 4, name: 'לרצות / להשביע רצון', desc: 'להתאים את עצמך לציפיות של הפרטנר כדי לזכות באישורו.', chubbuck: ['לגרום לך להיות מרוצה ממני', 'לגרום לך לאהוב אותי', 'לגרום לך להגיד "כל הכבוד"'] },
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

/**
 * One round: three of the action's Chubbuck actions and three wrong ones, each from a different action of a far
 * group and never one that also matches this action; shuffled.
 */
export function makeRound(action: AdlerAction, random: () => number = Math.random): Round {
  const right = shuffle(action.chubbuck, random).slice(0, 3);
  const wrong: string[] = [];
  for (const other of shuffle(ADLER_ACTIONS.filter((a) => !close(a.group, action.group)), random)) {
    const choices = other.chubbuck.filter((c) => !action.chubbuck.includes(c) && !wrong.includes(c));
    if (choices.length) wrong.push(choices[Math.floor(random() * choices.length)]);
    if (wrong.length === 3) break;
  }
  return {
    action,
    options: shuffle([...right.map((text) => ({ text, correct: true })), ...wrong.map((text) => ({ text, correct: false }))], random),
  };
}

/** A game: `count` different actions, in a random order. */
export function makeGame(count: number, random: () => number = Math.random): Round[] {
  return shuffle(ADLER_ACTIONS, random)
    .slice(0, Math.min(count, ADLER_ACTIONS.length))
    .map((a) => makeRound(a, random));
}
