import { beforeEach, expect, test } from "bun:test";
import { findApps, linkOf, loadApps, parseApps, type App } from "../public/apps.ts";
import { clearRecent, recentApps, rememberApp } from "../public/recent.ts";
import { memoryStorage } from "./helpers.ts";

const row = (over: Partial<App> = {}): App => ({
  id: "a",
  name: "Chess",
  description: "Play with peers",
  icon_url: "",
  author: null,
  has_mini: false,
  mini_slug: null,
  open_url: "https://chess.example/",
  sign_in: "site",
  widgets: 0,
  ...over,
});

beforeEach(() => void ((globalThis as any).localStorage = memoryStorage()));

test("only https addresses from the API become links", () => {
  const bad = ["http://a.example/", "javascript:alert(1)", "data:text/html,x", "//a.example", "", "https://user:pass@a.example/"];
  const items = [row(), ...bad.map((open_url, i) => row({ id: "bad" + i, open_url })), row({ id: "none", open_url: undefined })];
  expect(parseApps({ items }).map((a) => a.id)).toEqual(["a"]);
});

test("an answer of another shape is an error, not an empty list", () => {
  for (const body of [null, [], {}, { items: null }, { items: {} }, "x"]) expect(() => parseApps(body)).toThrow();
  expect(parseApps({ items: [] })).toEqual([]);
});

test("sign-in is promised only when the API says so", () => {
  const items = [row({ sign_in: "direct" }), row({ sign_in: "site" }), row({ sign_in: "soon" as any })];
  expect(parseApps({ items }).map((a) => a.sign_in)).toEqual(["direct", "site", "site"]);
});

test("a link carries the address as it is and tells the app nothing about this page", () => {
  const link = linkOf(row({ open_url: "https://chess.example/login?via=21id" }));
  expect(link.href).toBe("https://chess.example/login?via=21id");
  expect(link.target).toBe("_blank");
  expect(link.rel).toBe("noopener noreferrer");
});

test("search looks at name, description and author, in any case and word order", () => {
  const apps = [
    row({ id: "1", name: "Учёт времени", description: "Часы на кампусе" }),
    row({ id: "2", name: "O‘yin", description: "Shaxmat", author: "annabel" }),
    row({ id: "3", name: "Room booking", has_mini: true }),
  ];
  const find = (query: string, mini = false) => findApps(apps, query, mini).map((a) => a.id);
  expect(find("  ")).toEqual(["1", "2", "3"]);
  expect(find("УЧЕТ")).toEqual(["1"]);
  expect(find("кампусе учёт")).toEqual(["1"]);
  expect(find("o'yin")).toEqual(["2"]);
  expect(find("Anna")).toEqual(["2"]);
  expect(find("", true)).toEqual(["3"]);
  expect(find("учёт", true)).toEqual([]);
});

test("loading asks the public list without cookies and reports a failed answer", async () => {
  let asked: [string, RequestInit | undefined] = ["", undefined];
  const answer = (response: Response) => async (url: any, init?: RequestInit) => ((asked = [String(url), init]), response);
  expect(await loadApps("https://app.21id.uz", "ru", answer(Response.json({ items: [row()] })))).toHaveLength(1);
  expect(asked[0]).toBe("https://app.21id.uz/api/public/apps?lang=ru");
  expect(asked[1]?.credentials).toBe("omit");
  expect(new Headers(asked[1]?.headers).has("authorization")).toBe(false);
  await expect(loadApps("https://app.21id.uz", "ru", answer(Response.json({ items: [] }, { status: 503 })))).rejects.toThrow();
  await expect(loadApps("https://app.21id.uz", "ru", answer(new Response("<html>")))).rejects.toThrow();
});

test("recent apps: newest first, no repeats, at most six, cleared on request", () => {
  for (const id of ["1", "2", "3", "4", "5", "6", "7", "3"]) rememberApp(id);
  expect(recentApps()).toEqual(["3", "7", "6", "5", "4", "2"]);
  clearRecent();
  expect(recentApps()).toEqual([]);
});

test("damaged or blocked storage leaves no recent apps and no error", () => {
  for (const value of ["{", "{}", "null", '"x"']) {
    localStorage.setItem("directory:recent", value);
    expect(recentApps()).toEqual([]);
  }
  localStorage.setItem("directory:recent", '["1",2,null]');
  expect(recentApps()).toEqual(["1"]);
  const blocked = () => {
    throw new Error("blocked");
  };
  (globalThis as any).localStorage = { getItem: blocked, setItem: blocked, removeItem: blocked };
  rememberApp("1");
  clearRecent();
  expect(recentApps()).toEqual([]);
});
