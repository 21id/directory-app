// The page itself, on a stand-in browser: what a student sees and where the links lead.
import { afterEach, expect, mock, test } from "bun:test";
import { join } from "node:path";
import type { App } from "../public/apps.ts";
import type { WidgetCard } from "../public/widgets.ts";
import { openPage, type Options } from "./page.ts";

mock.module(join(import.meta.dir, "../21id.json"), () => ({ default: { slug: "directory", appId: "app-directory" } }));

const app = (id: string, over: Partial<App> = {}): App => ({
  id, name: id, description: `about ${id}`, icon_url: "", author: null, has_mini: false, mini_slug: null, open_url: `https://${id}.example/`, sign_in: "site", widgets: 0, ...over,
});
const APPS = [app("rooms", { has_mini: true, sign_in: "direct", author: "anna", icon_url: "https://rooms.example/i.png" }), app("chess"), app("evil", { open_url: "javascript:alert(1)" })];
const widget: WidgetCard = {
  id: "w1", key: "pulse", app: { id: "rooms", name: "rooms", icon_url: "", slug: "rooms" }, title: "Pulse", description: "Check-ins",
  sizes: ["small", "wide"], refresh_seconds: 60, has_data: false, frame_url: "https://rooms.21app.uz/_21id/widget/1/pulse",
  scopes: [{ id: "openid", title: "Confirm who you are", description: "", sensitive: false }], demo: {},
};
const orphan: WidgetCard = { ...widget, id: "w2", title: "Weather", sizes: ["small"], scopes: [], app: { id: "gone", name: "Unlisted", icon_url: "", slug: "x" } };

const realFetch = globalThis.fetch;
let api: { apps: number | "down"; widgets: number; token: number };
let page: ReturnType<typeof openPage>;
let boot = 0;

let pending = 0;
/** Waits until no request is open and the page had its turns to ask for the next one. */
const settle = async () => {
  for (let quiet = 0; quiet < 3; quiet = pending ? 0 : quiet + 1) await Bun.sleep(1);
};
/** For what arrives on its own time: a message on a port, a digest before the page leaves. */
const until = async (done: () => unknown) => {
  while (!done()) await Bun.sleep(1);
};
async function open(options: Options = {}, over: Partial<typeof api> = {}, apps = APPS, before?: (opened: typeof page) => void) {
  page = openPage(options);
  api = { apps: 200, widgets: 200, token: 200, ...over };
  const answer = async (input: string | URL | Request) => {
    const url = String(input);
    if (url.includes("/api/public/apps")) {
      if (api.apps === "down") throw new Error("offline");
      return Response.json({ items: apps }, { status: api.apps });
    }
    if (url.includes("/api/public/widgets")) return Response.json({ items: [widget, orphan] }, { status: api.widgets });
    const claims = Buffer.from(JSON.stringify({ given_name: "Anna" })).toString("base64url");
    return Response.json({ access_token: "secret-access", id_token: `x.${claims}.x` }, { status: api.token });
  };
  globalThis.fetch = (async (input: string | URL | Request) => {
    pending++;
    try {
      if (process.env.SLOW) await Bun.sleep(Number(process.env.SLOW));
      return await answer(input);
    } finally {
      pending--;
    }
  }) as typeof fetch;
  before?.(page);
  // A new module instance is a new visit of the page.
  await import(`../public/main.ts?visit=${++boot}`);
  await settle();
  return page;
}
afterEach(() => {
  globalThis.fetch = realFetch;
  page.close();
});

const type = async (text: string) => {
  const input = page.byId("search");
  input.oninput({ target: { value: text } });
  await settle();
};
const card = (name: string) => page.links().find((link) => link.getAttribute("class") === "card" && link.textContent.includes(name))!;

test("the second address of the app only leads to the main one", async () => {
  await open({ url: "https://directory.21app.uz/x" });
  expect(page.location.replaced).toBe("https://21app.uz/");
  expect(page.text()).toBe("");
});

test("every app link is https, opens apart and tells the app nothing about this page", async () => {
  await open();
  const links = page.byId("results").querySelectorAll("a");
  expect(links.map((link) => link.getAttribute("href"))).toEqual(["https://rooms.example/", "https://chess.example/"]);
  for (const link of links) expect([link.getAttribute("target"), link.getAttribute("rel")]).toEqual(["_blank", "noopener noreferrer"]);
  expect(page.text()).not.toContain("javascript:");
  expect(page.text("count")).toContain("2");
});

test("an icon that does not load is replaced by the first letter", async () => {
  await open();
  const image = page.byId("results").querySelector("img")!;
  expect(image.getAttribute("referrerpolicy")).toBe("no-referrer");
  image.onerror();
  expect(card("rooms").querySelectorAll(".glyph").map((glyph) => glyph.textContent)).toEqual(["R"]);
});

test("search, the mini-app filter and the way back from no result", async () => {
  await open();
  await type("chess");
  expect(page.byId("results").querySelectorAll("a")).toHaveLength(1);
  await type("zzz");
  expect(page.byId("widgets").hidden).toBe(true);
  page.byId("results").querySelector("button")!.click();
  expect(page.byId("results").querySelectorAll("a")).toHaveLength(2);
  expect(page.byId("search")).toBe(page.document.activeElement!);
  // A search that matches only a widget shows that widget, not "nothing found".
  await type("weather");
  expect(page.byId("results").textContent).toBe("");
  expect(page.byId("widgets").querySelectorAll(".widget").map((item) => item.hidden)).toEqual([true, false]);
  await type("");
  const [all, minis] = page.byId("tools").querySelectorAll("button");
  minis!.click();
  expect(page.byId("results").querySelectorAll("a")).toHaveLength(1);
  expect([all!.ariaPressed, minis!.ariaPressed]).toEqual(["false", "true"]);
});

test("an opened app is remembered on this device until cleared", async () => {
  await open();
  card("chess").click();
  await settle();
  expect(page.byId("recent").textContent).toContain("chess");
  // The same row is rebuilt under the finger, and keeps the focus.
  const again = page.byId("recent").querySelector("a")!;
  again.focus();
  again.onauxclick({ button: 2 });
  again.onauxclick({ button: 1 });
  await settle();
  expect(page.document.activeElement).toBe(page.byId("recent").querySelector("a"));
  page.byId("recent").querySelector("button")!.click();
  expect(page.byId("recent").textContent).toBe("");
});

test("a failing list offers a retry, which recovers", async () => {
  await open({}, { apps: 503 });
  expect(page.byId("tools").hidden).toBe(true);
  api.apps = 200;
  page.byId("results").querySelector("button")!.click();
  await settle();
  expect(page.byId("results").querySelectorAll("a")).toHaveLength(2);
});

test("without a connection the page says so and loads again once it is back", async () => {
  await open({}, { apps: "down" }, APPS, (opened) => (opened.navigator.onLine = false));
  const offline = page.byId("results").textContent;
  expect(offline).not.toBe("");
  api.apps = 200;
  page.navigator.onLine = true;
  page.window.dispatchEvent(new Event("online"));
  await settle();
  expect(page.byId("results").querySelectorAll("a")).toHaveLength(2);
  page.navigator.onLine = false;
  page.window.dispatchEvent(new Event("offline"));
  expect(page.byId("notices").textContent).not.toBe("");
  page.navigator.onLine = true;
  page.window.dispatchEvent(new Event("online"));
  expect(page.byId("notices").textContent).toBe("");
});

test("an empty list says so", async () => {
  await open({}, {}, []);
  expect(page.byId("results").querySelector("h2")).not.toBeNull();
  expect(page.byId("tools").hidden).toBe(true);
});

test("widgets run sandboxed, open their app only after a click in the frame, and can be retried", async () => {
  await open();
  const frame = page.byId("widgets").querySelector("iframe")!;
  expect([frame.getAttribute("sandbox"), frame.getAttribute("referrerpolicy"), frame.getAttribute("allow")]).toEqual(["allow-scripts", "no-referrer", ""]);
  const say = (data: object) => page.window.dispatchEvent(Object.assign(new Event("message"), { data, source: frame.contentWindow, origin: "null" }));
  let port: MessagePort | undefined;
  frame.contentWindow = { postMessage: ((_: unknown, __: string, ports: MessagePort[]) => (port = ports[0])) as any };
  say({ type: "21id:widget-ready" });
  const stage = page.byId("widgets").querySelector(".stage")!;
  expect(stage.dataset.ready).toBe("");

  const link = page.byId("widgets").querySelector(".widgetapp")!;
  let opened = 0;
  link.click = () => opened++;
  port!.postMessage({ type: "21id:widget-open" });
  await settle();
  expect(opened, "a widget cannot open anything by itself").toBe(0);
  frame.focus();
  page.navigator.userActivation.isActive = true;
  port!.postMessage({ type: "21id:widget-open" });
  await until(() => opened);
  expect(opened).toBe(1);

  const [small, wide] = page.byId("widgets").querySelector(".segmented")!.querySelectorAll("button");
  wide!.click();
  expect([stage.dataset.size, small!.ariaPressed]).toEqual(["wide", "false"]);

  say({ type: "21id:widget-gone" });
  expect(stage.querySelector("iframe")).toBeNull();
  stage.querySelector("button")!.click();
  expect(stage.querySelector("iframe")).not.toBeNull();
  port!.close();
});

test("a browser without widgets gets a note in the widget's place, and no retry", async () => {
  await open();
  const stage = page.byId("widgets").querySelector(".stage")!;
  const frame = stage.querySelector("iframe")!;
  page.window.dispatchEvent(Object.assign(new Event("message"), { data: { type: "21id:widget-unsupported" }, source: frame.contentWindow, origin: "null" }));
  expect(stage.querySelector("iframe")).toBeNull();
  expect(stage.textContent).toMatch(/This browser can’t show widgets yet|Этот браузер пока не умеет/);
  expect(stage.querySelector("button")).toBeNull();
});

test("failed widgets offer a retry and do not take the app list with them", async () => {
  await open({}, { widgets: 503 });
  expect(page.byId("results").querySelectorAll("a")).toHaveLength(2);
  api.widgets = 200;
  page.byId("widgets").querySelector("button")!.click();
  await settle();
  expect(page.byId("widgets").querySelectorAll(".widget")).toHaveLength(2);
});

test("language and theme are chosen, kept and restored", async () => {
  await open({ languages: ["ru-RU"], stored: { theme: "dark" } });
  expect([page.document.documentElement.lang, page.document.documentElement.dataset.theme]).toEqual(["ru", "dark"]);
  page.byId("theme").click();
  expect(page.localStorage.getItem("theme")).toBe("light");
  page.scheme.dispatchEvent(new Event("change"));
  page.byId("top").querySelector("select")!.onchange({ target: { value: "uz_new" } });
  await settle();
  expect([page.document.documentElement.lang, page.localStorage.getItem("lang")]).toEqual(["uz", "uz_new"]);
});

test("blocked storage still leaves a working page", async () => {
  await open({}, {}, APPS, (opened) => {
    opened.localStorage.getItem = opened.localStorage.setItem = () => {
      throw new Error("blocked");
    };
  });
  page.byId("theme").click();
  expect(page.document.documentElement.dataset.theme).toBe("dark");
  expect(page.byId("results").querySelectorAll("a")).toHaveLength(2);
});

test("inside another page there is no sign-in button", async () => {
  await open({ framed: true });
  expect(page.byId("signin")).toBeNull();
});

test("sign-in without a connection keeps the list and offers to try again", async () => {
  await open({}, {}, APPS, (opened) => (opened.navigator.onLine = false));
  page.navigator.onLine = false;
  page.byId("signin").click();
  await settle();
  expect(page.location.left).toBe("");
  expect(page.byId("notices").textContent).toContain("Try again");
  page.navigator.onLine = true;
  page.buttons("Try again")[0]!.click();
  await until(() => page.location.left);
  const left = new URL(page.location.left);
  expect([left.origin, left.searchParams.get("client_id"), left.searchParams.get("redirect_uri")]).toEqual(["https://issuer.test", "app-directory", "https://21app.uz/"]);
  // Back from the sign-in page with the browser's button: the button works again.
  expect(page.byId("signin").getAttribute("disabled")).toBe("");
  page.window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: false }));
  page.window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true }));
  expect(page.byId("signin").getAttribute("disabled")).toBeNull();
});

/** The state the tab saved before it left for 21ID. */
const left = (opened: typeof page) => opened.sessionStorage.setItem("21id:pkce", JSON.stringify({ state: "s", verifier: "v", redirectUri: "https://21app.uz/", page: "/" }));

test("the return from 21ID shows the name, keeps no token and signs out on request", async () => {
  await open({ url: "https://21app.uz/?code=c&state=s" }, {}, APPS, left);
  expect(page.byId("top").textContent).toContain("Anna");
  expect(page.sessionStorage.all()).not.toContain("secret-access");
  expect(page.location.search).toBe("");
  page.buttons("Sign out")[0]!.click();
  expect(page.byId("top").textContent).not.toContain("Anna");
  expect(page.sessionStorage.all()).toBe("");
  expect(page.document.activeElement).toBe(page.byId("signin"));
  page.buttons("Close")[0]!.click();
  expect(page.byId("notices").textContent).toBe("");
});

test("a cancelled, forged or refused return signs nobody in and says why", async () => {
  const seen: string[] = [];
  for (const [query, token] of [["?error=access_denied&state=s", 200], ["?code=c&state=forged", 200], ["?code=c&state=s", 400]] as const) {
    await open({ url: `https://21app.uz/${query}` }, { token }, APPS, left);
    seen.push(page.byId("notices").textContent);
    expect(page.byId("signin").getAttribute("disabled")).toBeNull();
    expect(page.location.search).toBe("");
    page.close();
  }
  expect(seen[0]).not.toBe(seen[1]);
  expect(seen[1]).toBe(seen[2]!);
  expect(seen[1]).toContain("Try again");
  page = openPage();
});
