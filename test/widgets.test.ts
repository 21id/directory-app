import { afterEach, beforeEach, expect, test } from "bun:test";
import { findWidgets, loadWidgets, parseWidgets, preview, type WidgetCard } from "../public/widgets.ts";

const card = (over: Partial<WidgetCard> = {}): WidgetCard => ({
  id: "w1",
  key: "peers",
  app: { id: "a1", name: "Rooms", icon_url: "", slug: "rooms" },
  title: "Кто на кампусе",
  description: "Число пиров",
  sizes: ["small", "wide"],
  refresh_seconds: 300,
  has_data: true,
  frame_url: "https://rooms.21app.uz/_21id/widget/3/peers",
  scopes: [],
  demo: { free: 4 },
  ...over,
});

const g = globalThis as any;
let sent: { data: any; target: string; ports: MessagePort[] }[] = [];
let frame: any;
let states: string[] = [];
let opened = 0;
let stop: (() => void) | undefined;
const pause = (ms = 20) => new Promise((resolve) => setTimeout(resolve, ms));
/** A message on a port arrives in its own time: wait for it, not for a guessed while. */
const until = async (done: () => unknown) => {
  while (!done()) await pause(1);
};
const say = (data: unknown, over: object = {}) => g.window.dispatchEvent(Object.assign(new Event("message"), { data, source: frame.contentWindow, origin: "null", ...over }));

function start(over: Partial<WidgetCard> = {}, wait = 10_000) {
  const running = preview(frame, card(over), { size: "small", theme: "light", lang: "ru" }, { ready: () => states.push("ready"), failed: () => states.push("failed"), unsupported: () => states.push("unsupported"), open: () => opened++ }, wait);
  stop = running.stop;
  return running;
}
/** What the widget hears on its port. */
function hear() {
  const heard: any[] = [];
  const port = sent[0]!.ports[0]!;
  port.onmessage = ({ data }) => heard.push(data);
  return { heard, port };
}

beforeEach(() => {
  sent = [];
  states = [];
  opened = 0;
  g.window = new EventTarget();
  frame = Object.assign(new EventTarget(), { contentWindow: { postMessage: (data: any, target: string, ports: MessagePort[]) => sent.push({ data, target, ports }) } });
});
afterEach(() => {
  stop?.();
  for (const { ports } of sent) ports[0]!.close();
  delete g.window;
});

test("only web addresses become frames, and another shape is an error", () => {
  const bad = ["javascript:alert(1)", "data:text/html,x", "", "/widget"].map((frame_url) => card({ frame_url }));
  expect(parseWidgets({ items: [card(), ...bad, card({ sizes: [] })] })).toHaveLength(1);
  expect(() => parseWidgets({})).toThrow();
});

test("the public list is asked without cookies", async () => {
  let asked: any[] = [];
  expect(await loadWidgets("https://app.21id.uz", "uz_new", async (...args) => ((asked = args), Response.json({ items: [card()] })))).toHaveLength(1);
  expect(asked[0]).toBe("https://app.21id.uz/api/public/widgets?lang=uz_new");
  expect(asked[1].credentials).toBe("omit");
});

test("search finds a widget by its own texts and by its app", () => {
  const list = [card(), card({ id: "w2", title: "Library", description: "New books", app: { id: "a2", name: "Books", icon_url: "", slug: "books" } })];
  expect(findWidgets(list, "кампусе").map((w) => w.id)).toEqual(["w1"]);
  expect(findWidgets(list, "BOOKS").map((w) => w.id)).toEqual(["w2"]);
  expect(findWidgets(list, "")).toHaveLength(2);
});

test("a widget gets its demo data over a private port, and nothing about the student", async () => {
  start();
  say({ type: "21id:widget-ready" });
  say({ type: "21id:widget-ready" });
  expect(sent).toHaveLength(1);
  expect(sent[0]!.data).toEqual({ type: "21id:widget-port" });
  const { heard } = hear();
  await until(() => heard.length >= 2);
  expect(heard[0]).toEqual({ type: "21id:widget-init", size: "small", theme: "light", lang: "ru", demo: true });
  expect(heard[1]).toEqual({ type: "21id:widget-data", data: { free: 4 }, at: expect.any(String) });
  expect(heard).toHaveLength(2);
});

test("size and theme changes reach the widget; a widget without data gets none", async () => {
  const running = start({ has_data: false });
  running.update({ size: "wide", theme: "dark", lang: "ru" });
  say({ type: "21id:widget-ready" });
  const { heard } = hear();
  running.update({ size: "wide", theme: "light", lang: "ru" });
  await until(() => heard.length >= 2);
  expect(heard.map((m) => [m.type, m.size, m.theme])).toEqual([
    ["21id:widget-init", "wide", "dark"],
    ["21id:widget-init", "wide", "light"],
  ]);
});

test("messages from any other window or a page with an origin are ignored", () => {
  start();
  say({ type: "21id:widget-ready" }, { source: {} });
  say({ type: "21id:widget-ready" }, { origin: "https://rooms.21app.uz" });
  say(null);
  say({ type: "21id:widget-gone" }, { source: {} });
  expect(sent).toHaveLength(0);
  expect(states).toEqual([]);
});

test("a widget that leaves its page or never answers is reported once", async () => {
  start();
  say({ type: "21id:widget-ready" });
  say({ type: "21id:widget-gone" });
  say({ type: "21id:widget-gone" });
  expect(states).toEqual(["ready", "failed"]);
  stop!();
  states = [];
  start({}, 10);
  await pause();
  expect(states, "a frame that waits to be scrolled to is not late").toEqual([]);
  frame.dispatchEvent(new Event("load"));
  await pause(40);
  expect(states).toEqual(["failed"]);
});

test("a widget may ask to open its app; refresh requests go nowhere", async () => {
  start();
  say({ type: "21id:widget-ready" });
  const { port, heard } = hear();
  await until(() => heard.length >= 2);
  port.postMessage({ type: "21id:widget-refresh" });
  port.postMessage({ type: "21id:widget-open", path: "//evil.example" });
  await until(() => opened);
  expect(opened).toBe(1);
  expect(heard).toHaveLength(2);
});

test("a browser that may not run widgets is told apart from a broken widget", async () => {
  start({}, 10);
  frame.dispatchEvent(new Event("load"));
  say({ type: "21id:widget-unsupported" });
  await pause(40);
  expect(states).toEqual(["unsupported"]);
});
