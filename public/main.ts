import config from "../21id.json";
import { findApps, linkOf, loadApps, type App } from "./apps.ts";
import { el } from "./dom.ts";
import { LANG_CODES, LANG_NAMES, LANGS, pickLang, translate, type Key, type Lang } from "./i18n.ts";
import { icon, type IconName } from "./icons.ts";
import { clearRecent, recentApps, rememberApp } from "./recent.ts";
import { finishSignIn, signOut, startSignIn, storedName } from "./signin.ts";
import { findWidgets, loadWidgets, preview, type Size, type WidgetCard } from "./widgets.ts";

const $ = (id: string) => document.getElementById(id)!;
const meta = (name: string) => document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)!.content;

const portal = meta("21id-portal");
// Written by `21id link`. Sign-in pages refuse to open in a frame, and a student there is signed in anyway.
const clientId = window.parent === window ? (config as { appId?: string }).appId : undefined;
const signInOptions = { clientId: clientId ?? "", issuer: meta("21id-issuer") };

const stored = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const store = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The choice then lasts until the page closes.
  }
};

let lang: Lang = pickLang(stored("lang"), ...navigator.languages);
let apps: App[] = [];
let status: "loading" | "ready" | "failed" | "offline" = "loading";
let widgets: WidgetCard[] = [];
/** Frames on the page; each hears about a new theme. */
let previews: { stop(): void; look(): void }[] = [];
let query = "";
let miniOnly = false;
let name = clientId ? storedName() : null;
/** Sign-in is under way: leaving for 21ID, or finishing after the return. */
let busy = new URLSearchParams(location.search).has("code");
let notice: "cancelled" | "signInFailed" | "signedOut" | null = null;

const t = (key: Key, values?: Record<string, string | number>) => translate(lang, key, values);
const dark = () => (document.documentElement.dataset.theme ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark";

// Header

async function goSignIn() {
  notice = null;
  busy = true;
  header();
  notices();
  try {
    // Leaving without a connection would replace the list with the browser's error page.
    if (!navigator.onLine) throw new Error("offline");
    await startSignIn(signInOptions);
  } catch {
    busy = false;
    notice = "signInFailed";
    header();
    notices();
  }
}

function account() {
  if (name)
    return [
      el("span", { class: "who", title: t("signedIn", { name }) }, el("span", { class: "hidden" }, t("signedIn", { name })), el("span", { class: "name", "aria-hidden": "true" }, name)),
      el(
        "button",
        {
          class: "iconbutton",
          "aria-label": t("signOut"),
          title: t("signOut"),
          onclick: () => {
            signOut();
            name = null;
            notice = "signedOut";
            header();
            notices();
            $("signin").focus();
          },
        },
        icon("log-out", 18),
      ),
    ];
  if (!clientId) return [];
  return [
    el("button", { id: "signin", class: "primary", "aria-label": t("signIn"), disabled: busy, onclick: goSignIn }, el("span", { class: "wide" }, t("signIn")), el("span", { class: "narrow" }, t("signInShort"))),
  ];
}

function header() {
  $("top").replaceChildren(
    el("a", { href: "/", class: "home", "aria-label": `21ID ${t("apps")}` }, el("img", { src: "/brand/logo/21id-blue.svg", alt: "", width: 49, height: 24 }), el("span", { class: "wide" }, t("apps"))),
    el(
      "div",
      { class: "prefs" },
      el(
        "label",
        { class: "lang" },
        icon("globe"),
        el("span", { class: "wide" }, LANG_NAMES[lang]),
        el("span", { class: "narrow" }, LANG_CODES[lang]),
        el(
          "select",
          {
            "aria-label": t("language"),
            onchange: (event: Event) => {
              lang = (event.target as HTMLSelectElement).value as Lang;
              store("lang", lang);
              page();
              $("top").querySelector("select")!.focus();
            },
          },
          LANGS.map((l) => el("option", { value: l, selected: l === lang }, LANG_NAMES[l])),
        ),
      ),
      el(
        "button",
        {
          class: "iconbutton",
          id: "theme",
          "aria-label": t("theme"),
          title: t("theme"),
          onclick: () => {
            document.documentElement.dataset.theme = dark() ? "light" : "dark";
            store("theme", document.documentElement.dataset.theme);
            themed();
            $("theme").focus();
          },
        },
        icon(dark() ? "sun" : "moon", 18),
      ),
      ...account(),
    ),
  );
}

function themed() {
  header();
  for (const each of previews) each.look();
}

function notices() {
  const offline = status === "ready" && !navigator.onLine;
  $("notices").replaceChildren(
    ...(offline ? [el("p", { class: "notice warn" }, icon("wifi-off", 18), el("span", {}, t("offlineList")))] : []),
    ...(notice
      ? [
          el(
            "p",
            { class: "notice" },
            el("span", {}, t(notice)),
            notice === "signInFailed" && el("button", { class: "small", onclick: goSignIn }, t("retry")),
            el("button", { class: "iconbutton small ghost", "aria-label": t("close"), onclick: () => ((notice = null), notices()) }, icon("x")),
          ),
        ]
      : []),
  );
}

// Apps

function glyph(app: App) {
  const letter = () => el("span", { class: "glyph", "aria-hidden": "true" }, [...app.name.trim()][0]?.toUpperCase());
  if (!app.icon_url) return letter();
  const image = el("img", { class: "glyph", src: app.icon_url, alt: "", width: 48, height: 48, loading: "lazy", referrerpolicy: "no-referrer" });
  image.onerror = () => image.replaceWith(letter());
  return image;
}

/** What the tap will do, said before it. */
const promise = (app: App) => el("span", { class: `promise ${app.sign_in}` }, icon(app.sign_in === "direct" ? "log-in" : "globe"), t(app.sign_in));

function opener(app: App, kind: string, ...children: Node[]) {
  const opened = () => {
    rememberApp(app.id);
    // After the browser has followed the link: the row is rebuilt and may hold that very link.
    setTimeout(() => {
      const inside = $("recent").contains(document.activeElement);
      recent();
      if (inside) $("recent").querySelector("a")?.focus();
    });
  };
  return el(
    "a",
    { ...linkOf(app), class: kind, onclick: opened, onauxclick: (event: MouseEvent) => event.button === 1 && opened() },
    ...children,
    el("span", { class: "hidden" }, `, ${t("newTab")}`),
  );
}

const card = (app: App) =>
  el(
    "li",
    {},
    opener(
      app,
      "card",
      el(
        "span",
        { class: "cardhead" },
        glyph(app),
        el("span", { class: "title" }, el("strong", {}, app.name), app.author ? el("small", {}, t("by", { author: app.author })) : null),
      ),
      el("span", { class: "about" }, app.description),
      el("span", { class: "cardfoot" }, promise(app), app.has_mini ? el("span", { class: "chip" }, t("mini")) : null, icon("arrow-up-right", 18)),
    ),
  );

function recent() {
  const opened = recentApps().flatMap((id) => apps.find((app) => app.id === id) ?? []);
  $("recent").replaceChildren(
    ...(opened.length && !query.trim() && !miniOnly
      ? [
          el(
            "div",
            { class: "sectionhead" },
            el("h2", {}, t("recent")),
            el("small", {}, t("recentHelp")),
            el("button", { class: "small", onclick: () => (clearRecent(), recent(), $("search").focus()) }, t("clear")),
          ),
          el(
            "ul",
            { class: "row" },
            opened.map((app) => el("li", {}, opener(app, "chipcard", glyph(app), el("span", { class: "title" }, el("strong", { title: app.name }, app.name), promise(app))))),
          ),
        ]
      : []),
  );
}

// Widgets

function widgetCard(widget: WidgetCard) {
  let size = widget.sizes[0]!;
  let running: ReturnType<typeof preview> | undefined;
  const stage = el("div", { class: "stage" });
  const app = apps.find((app) => app.id === widget.app.id);
  const link = app && opener(app, "widgetapp", el("strong", {}, app.name), promise(app));
  const view = () => ({ size, theme: dark() ? ("dark" as const) : ("light" as const), lang });
  const show = () => {
    const frame = el("iframe", { src: widget.frame_url, sandbox: "allow-scripts", allow: "", referrerpolicy: "no-referrer", loading: "lazy", title: widget.title });
    running?.stop();
    running = preview(frame, widget, view(), {
      // Hidden until then: a missing page would show the server's bare answer.
      ready: () => (stage.dataset.ready = ""),
      failed: () => stage.replaceChildren(el("p", {}, t("widgetFailed")), el("button", { class: "small", onclick: show }, t("retry"))),
      unsupported: () => stage.replaceChildren(el("p", {}, t("widgetUnsupported"))),
      // Only after a click in this very frame, and only to the address from the app list.
      open: () => document.activeElement === frame && navigator.userActivation?.isActive && link?.click(),
    });
    delete stage.dataset.ready;
    stage.replaceChildren(frame);
  };
  const resize = (next: Size) => {
    size = next;
    stage.dataset.size = size;
    running?.update(view());
  };
  resize(size);
  show();
  previews.push({ stop: () => running?.stop(), look: () => running?.update(view()) });
  return el(
    "li",
    { class: "widget", "data-id": widget.id },
    el("div", { class: "widgethead" }, el("h3", {}, widget.title), el("span", { class: "chip" }, t("demoData"))),
    el("p", {}, widget.description),
    el("div", { class: "stagebox" }, stage),
    widget.sizes.length > 1 && choices("size", size, widget.sizes.map((value) => [value, value] as const), resize),
    widget.scopes.length > 0 && el("small", {}, t("asks", { list: widget.scopes.map((scope) => scope.title).join(", ") })),
    link ?? el("strong", {}, widget.app.name),
  );
}

function widgetSection(failed = false) {
  for (const each of previews) each.stop();
  previews = [];
  $("widgets").replaceChildren(
    ...(failed
      ? [el("h2", {}, t("widgets")), el("p", { class: "inline" }, t("widgetsFailed"), el("button", { class: "small", onclick: loadAllWidgets }, t("retry")))]
      : widgets.length
        ? [el("h2", {}, t("widgets")), el("p", {}, t("widgetsHint")), el("ul", { class: "grid" }, widgets.map(widgetCard))]
        : []),
  );
  // A search typed meanwhile may match only a widget.
  if (query) list();
  else filterWidgets();
}

/** Hides cards instead of rebuilding them, so typing does not reload the frames. */
function filterWidgets() {
  const found = new Set(findWidgets(widgets, query).map((widget) => widget.id));
  for (const item of $("widgets").querySelectorAll<HTMLElement>(".widget")) item.hidden = !found.has(item.dataset.id!);
  $("widgets").hidden = !found.size && (widgets.length > 0 || Boolean(query.trim()));
}

async function loadAllWidgets() {
  const wanted = lang;
  let failed = false;
  const loaded = await loadWidgets(portal, wanted).catch(() => ((failed = true), []));
  // The titles have a language: an answer for the previous one is late.
  if (wanted !== lang) return;
  widgets = loaded;
  widgetSection(failed);
}

function empty(name: IconName, title: Key, hint: Key, action?: HTMLElement) {
  return el("div", { class: "empty" }, icon(name, 32), el("h2", {}, t(title)), el("p", {}, t(hint)), action);
}

function list() {
  const found = findApps(apps, query, miniOnly);
  const retry = () => el("button", { class: "primary", onclick: load }, icon("refresh-cw"), t("retry"));
  $("tools").hidden = status !== "ready" || !apps.length;
  $("results").ariaBusy = String(status === "loading");
  $("count").textContent = status === "loading" ? t("loading") : status === "ready" && apps.length ? t("found", { n: found.length }) : "";
  $("results").replaceChildren(
    status === "loading"
      ? el("div", { class: "grid", "aria-hidden": "true" }, Array.from({ length: 6 }, () => el("div", { class: "skeleton" })))
      : status === "offline"
        ? empty("wifi-off", "offline", "offlineHint", retry())
        : status === "failed"
          ? empty("refresh-cw", "failed", "failedHint", retry())
          : !apps.length
            ? empty("layout-grid", "empty", "emptyHint")
            : found.length
              ? el("ul", { class: "grid" }, found.map(card))
              : findWidgets(widgets, query).length
                ? "" // The match is among the widgets below.
                : empty("search-x", "nothing", "nothingHint", el("button", { onclick: showAll }, t("showAll"))),
  );
  recent();
  filterWidgets();
}

function showAll() {
  query = "";
  miniOnly = false;
  tools();
  list();
  $("search").focus();
}

/** A row of buttons, one of them pressed. */
function choices<T>(label: Key, chosen: T, options: (readonly [value: T, label: Key])[], choose: (value: T) => void) {
  const buttons = options.map(([value, text]) =>
    el(
      "button",
      {
        "aria-pressed": String(value === chosen),
        onclick: (event: Event) => {
          for (const button of buttons) button.ariaPressed = String(button === event.currentTarget);
          choose(value);
        },
      },
      t(text),
    ),
  );
  return el("div", { class: "segmented", role: "group", "aria-label": t(label) }, buttons);
}

function tools() {
  $("tools").replaceChildren(
    el(
      "label",
      { class: "searchbox" },
      icon("search", 18),
      el("input", {
        id: "search",
        type: "search",
        value: query,
        placeholder: t("search"),
        "aria-label": t("search"),
        autocomplete: "off",
        oninput: (event: Event) => {
          query = (event.target as HTMLInputElement).value;
          list();
        },
      }),
    ),
    choices("filter", miniOnly, [[false, "all"], [true, "withMini"]], (value) => {
      miniOnly = value;
      list();
    }),
  );
}

function page() {
  document.documentElement.lang = lang === "uz_new" ? "uz" : lang;
  document.title = t("title");
  header();
  $("view").replaceChildren(
    el("div", { id: "notices", role: "status" }),
    el("div", { class: "lead" }, el("h1", {}, t("title")), el("p", {}, t("lead"))),
    el("div", { id: "tools" }),
    el("section", { id: "recent" }),
    el("p", { id: "count", role: "status" }),
    el("section", { id: "results" }),
    el("section", { id: "widgets" }),
  );
  $("foot").replaceChildren(el("a", { href: "https://21id.uz" }, t("about")));
  tools();
  notices();
  list();
  // A new language needs new titles; before the first list there is nothing to show yet.
  if (status === "ready") void loadAllWidgets();
}

async function load() {
  status = "loading";
  list();
  try {
    apps = await loadApps(portal, lang);
    status = "ready";
    void loadAllWidgets();
  } catch {
    status = navigator.onLine ? "failed" : "offline";
  }
  list();
  notices();
}

function start() {
  const theme = stored("theme");
  if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
  page();
  void load();
  // The list never waits for sign-in.
  if (clientId)
    void finishSignIn(signInOptions).then((result) => {
      if (!result) return;
      busy = false;
      if ("name" in result) name = result.name;
      else notice = result.problem === "cancelled" ? "cancelled" : "signInFailed";
      header();
      notices();
    });
  window.addEventListener("online", () => (status === "ready" || status === "loading" ? notices() : void load()));
  window.addEventListener("offline", notices);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", themed);
  // Back from the sign-in page: the browser restores this one as it was left.
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    busy = false;
    header();
  });
}

// The API answers only the main address, so the app's second one leads there.
if (location.hostname === "directory.21app.uz") location.replace("https://21app.uz/");
else start();
