/** Five languages. New-alphabet Uzbek is spelled from the old one. */
export const LANGS = ["en", "ru", "uz", "uz_new", "tg"] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_NAMES: Record<Lang, string> = { en: "English", ru: "Русский", uz: "O‘zbekcha", uz_new: "Özbekça", tg: "Тоҷикӣ" };
/** For the narrow header. */
export const LANG_CODES: Record<Lang, string> = { en: "EN", ru: "RU", uz: "UZ", uz_new: "ÖZ", tg: "TG" };

// key: [English, Russian, Uzbek, Tajik]
export const rows = {
  apps: ["Apps", "Приложения", "Ilovalar", "Барномаҳо"],
  title: ["Apps with 21ID", "Приложения с 21ID", "21ID bilan ilovalar", "Барномаҳо бо 21ID"],
  lead: [
    "Apps marked “Signs in with 21ID” start sign-in at once. If you are already signed in to 21ID, you only confirm. The others open their site.",
    "С пометкой «Вход через 21ID» приложение сразу начнёт вход. Если вы уже вошли в 21ID, останется подтвердить. Остальные откроют свой сайт.",
    "“21ID orqali kirish” belgisi bor ilova kirishni darhol boshlaydi. 21ID hisobingizga kirgan bo‘lsangiz, faqat tasdiqlaysiz. Qolganlari o‘z saytini ochadi.",
    "Барнома бо қайди «Вуруд бо 21ID» воридшавиро дарҳол оғоз мекунад. Агар аллакай ба 21ID ворид шуда бошед, танҳо тасдиқ мекунед. Дигарон сайти худро мекушоянд.",
  ],
  direct: ["Signs in with 21ID", "Вход через 21ID", "21ID orqali kirish", "Вуруд бо 21ID"],
  site: ["Opens its site", "Откроется сайт", "Saytini ochadi", "Сайташро мекушояд"],
  newTab: ["opens in a new tab", "откроется в новой вкладке", "yangi varaqda ochiladi", "дар варақаи нав кушода мешавад"],
  mini: ["Mini-app", "Мини-приложение", "Mini-ilova", "Мини-барнома"],
  by: ["by {author}", "автор: {author}", "muallif: {author}", "муаллиф: {author}"],
  search: ["Search apps", "Поиск приложений", "Ilova qidirish", "Ҷустуҷӯи барнома"],
  filter: ["Show", "Показать", "Ko‘rsatish", "Нишон додан"],
  all: ["All", "Все", "Hammasi", "Ҳама"],
  withMini: ["With a mini-app", "С мини-приложением", "Mini-ilovasi bor", "Бо мини-барнома"],
  found: ["Apps: {n}", "Приложений: {n}", "Ilovalar: {n}", "Барномаҳо: {n}"],
  recent: ["Recently opened", "Недавно открытые", "Yaqinda ochilgan", "Ба наздикӣ кушодашуда"],
  recentHelp: ["Kept only in this browser", "Хранятся только в этом браузере", "Faqat shu brauzerda saqlanadi", "Танҳо дар ҳамин браузер нигоҳ дошта мешавад"],
  clear: ["Clear", "Очистить", "Tozalash", "Тоза кардан"],
  loading: ["Loading apps…", "Загружаем приложения…", "Ilovalar yuklanmoqda…", "Барномаҳо бор мешаванд…"],
  empty: ["No apps yet", "Приложений пока нет", "Hozircha ilovalar yo‘q", "Ҳоло барнома нест"],
  emptyHint: ["Apps appear here once 21ID approves them.", "Они появятся здесь, когда 21ID их одобрит.", "21ID tasdiqlagan ilovalar shu yerda chiqadi.", "Барномаҳо пас аз тасдиқи 21ID дар ин ҷо пайдо мешаванд."],
  nothing: ["Nothing found", "Ничего не найдено", "Hech narsa topilmadi", "Чизе ёфт нашуд"],
  nothingHint: ["Try another word or show all apps.", "Измените запрос или покажите все приложения.", "Boshqa so‘z yozing yoki barcha ilovalarni ko‘rsating.", "Калимаи дигар нависед ё ҳамаи барномаҳоро нишон диҳед."],
  showAll: ["Show all apps", "Показать все", "Hammasini ko‘rsatish", "Ҳамаро нишон додан"],
  failed: ["Could not load the apps", "Не удалось загрузить приложения", "Ilovalarni yuklab bo‘lmadi", "Барномаҳо бор нашуданд"],
  failedHint: ["The problem is on our side. Try again in a minute.", "Проблема на нашей стороне. Повторите через минуту.", "Muammo bizning tomonda. Bir daqiqadan keyin qayta urining.", "Мушкилӣ аз ҷониби мост. Пас аз як дақиқа такрор кунед."],
  offline: ["You are offline", "Нет подключения к интернету", "Internet aloqasi yo‘q", "Пайвасти интернет нест"],
  offlineHint: ["The list loads by itself when the connection returns.", "Список загрузится сам, когда связь появится.", "Aloqa tiklansa, ro‘yxat o‘zi yuklanadi.", "Вақте пайваст барқарор шавад, рӯйхат худаш бор мешавад."],
  offlineList: ["You are offline. Apps will open when the connection returns.", "Нет подключения к интернету. Приложения откроются, когда связь появится.", "Internet aloqasi yo‘q. Aloqa tiklansa, ilovalar ochiladi.", "Пайвасти интернет нест. Барномаҳо баъди барқароршавии он кушода мешаванд."],
  retry: ["Try again", "Повторить", "Qayta urinish", "Такрор"],
  signIn: ["Sign in with 21ID", "Войти через 21ID", "21ID orqali kiring", "Бо 21ID ворид шавед"],
  signInShort: ["Sign in", "Войти", "Kirish", "Вуруд"],
  signedIn: ["Signed in as {name}", "Вы вошли как {name}", "{name} sifatida kirdingiz", "Шумо ҳамчун {name} ворид шудед"],
  signOut: ["Sign out", "Выйти", "Chiqish", "Баромадан"],
  signedOut: ["You signed out of this page. You may still be signed in to 21ID itself.", "Вы вышли на этой странице. В самом 21ID вход может сохраниться.", "Bu sahifadan chiqdingiz. 21ID’ning o‘zida kirish saqlanib qolishi mumkin.", "Шумо аз ин саҳифа баромадед. Дар худи 21ID воридшавӣ метавонад боқӣ монад."],
  cancelled: ["Sign-in was cancelled. All apps still open without it.", "Вход отменён. Все приложения открываются и без него.", "Kirish bekor qilindi. Ilovalar busiz ham ochiladi.", "Воридшавӣ бекор шуд. Барномаҳо бе он ҳам кушода мешаванд."],
  signInFailed: ["Could not sign you in. All apps still open without it.", "Не удалось войти. Все приложения открываются и без входа.", "Kirib bo‘lmadi. Ilovalar kirmasdan ham ochiladi.", "Ворид шудан муяссар нашуд. Барномаҳо бе он ҳам кушода мешаванд."],
  widgets: ["Widgets", "Виджеты", "Vidjetlar", "Виҷетҳо"],
  widgetUnsupported: ["This browser can’t show widgets yet. Try the latest Chrome, Edge, Firefox or Safari.", "Этот браузер пока не умеет показывать виджеты. Попробуйте последнюю версию Chrome, Edge, Firefox или Safari.", "Bu brauzer hozircha vidjetlarni ko‘rsata olmaydi. Chrome, Edge, Firefox yoki Safari’ning so‘nggi versiyasini sinab ko‘ring.", "Ин браузер ҳоло виҷетҳоро нишон дода наметавонад. Версияи охирини Chrome, Edge, Firefox ё Safari-ро санҷед."],
  widgetsHint: ["Small parts of apps for the 21ID main screen. Everything here is example data.", "Небольшие части приложений для главного экрана 21ID. Здесь всё показано на примерах.", "21ID bosh ekrani uchun ilovalarning kichik qismlari. Bu yerda hammasi namuna ma’lumotlar bilan.", "Қисмҳои хурди барномаҳо барои экрани асосии 21ID. Дар ин ҷо ҳама чиз бо маълумоти намунавӣ аст."],
  demoData: ["Demo data", "Демо-данные", "Demo ma’lumot", "Маълумоти намоишӣ"],
  size: ["Size", "Размер", "O‘lcham", "Андоза"],
  small: ["Small", "Малый", "Kichik", "Хурд"],
  wide: ["Wide", "Широкий", "Keng", "Васеъ"],
  large: ["Large", "Большой", "Katta", "Калон"],
  asks: ["Asks for: {list}", "Запросит: {list}", "So‘raydi: {list}", "Мепурсад: {list}"],
  widgetFailed: ["The widget did not answer", "Виджет не отвечает", "Vidjet javob bermadi", "Виҷет ҷавоб надод"],
  widgetsFailed: ["Could not load the widgets.", "Не удалось загрузить виджеты.", "Vidjetlarni yuklab bo‘lmadi.", "Виҷетҳо бор нашуданд."],
  close: ["Close", "Закрыть", "Yopish", "Пӯшидан"],
  theme: ["Theme", "Тема", "Mavzu", "Мавзӯъ"],
  language: ["Language", "Язык", "Til", "Забон"],
  about: ["About 21ID", "Что такое 21ID", "21ID haqida", "Дар бораи 21ID"],
} satisfies Record<string, [string, string, string, string]>;
export type Key = keyof typeof rows;

const NEW: Record<string, string> = { "O‘": "Ö", "o‘": "ö", "G‘": "Ğ", "g‘": "ğ", Sh: "Ş", sh: "ş", Ch: "Ç", ch: "ç" };
const newAlphabet = (text: string) => text.replace(/[OoGg]‘|[Ss]h|[Cc]h/g, (letter) => NEW[letter]!);

export function translate(lang: Lang, key: Key, values: Record<string, string | number> = {}): string {
  const row = rows[key];
  const text = lang === "ru" ? row[1] : lang === "uz" ? row[2] : lang === "uz_new" ? newAlphabet(row[2]) : lang === "tg" ? row[3] : row[0];
  return text.replace(/\{(\w+)\}/g, (all, name) => String(values[name] ?? all));
}

export const pickLang = (...wanted: (string | null | undefined)[]): Lang => {
  for (const value of wanted) {
    const found = LANGS.find((l) => l === value) ?? LANGS.find((l) => l === value?.slice(0, 2));
    if (found) return found;
  }
  return "en";
};
