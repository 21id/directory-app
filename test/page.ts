/**
 * Just enough of a browser for `public/main.ts`: a tree of elements, the few selectors the page
 * uses, and the globals it reads. No HTML parsing: the page builds everything with `el()`.
 */
import { memoryStorage } from "./helpers.ts";

export class Node_ extends EventTarget {
  children: (Node_ | string)[] = [];
  parent: Node_ | null = null;
  attributes = new Map<string, string>();
  dataset: Record<string, string> = {};
  hidden = false;
  value = "";
  ariaBusy = "";
  ariaPressed = "";
  contentWindow = { postMessage: () => {} };
  [handler: string]: any;

  constructor(readonly tag: string, private page: { activeElement: Node_ | null }) {
    super();
  }
  setAttribute(name: string, value: string) {
    this.attributes.set(name, value);
    if (name.startsWith("data-")) this.dataset[name.slice(5)] = value;
  }
  getAttribute(name: string) {
    return this.attributes.get(name) ?? null;
  }
  append(...children: (Node_ | string)[]) {
    for (const child of children) {
      if (typeof child !== "string") child.parent = this;
      this.children.push(child);
    }
  }
  replaceChildren(...children: (Node_ | string)[]) {
    this.children = [];
    this.append(...children);
  }
  replaceWith(other: Node_) {
    const siblings = this.parent!.children;
    other.parent = this.parent;
    siblings[siblings.indexOf(this)] = other;
  }
  get elements(): Node_[] {
    return this.children.flatMap((child) => (typeof child === "string" ? [] : [child, ...child.elements]));
  }
  get textContent(): string {
    return this.children.map((child) => (typeof child === "string" ? child : child.textContent)).join("");
  }
  set textContent(text: string) {
    this.replaceChildren(text);
  }
  matches(selector: string) {
    if (selector.startsWith(".")) return (this.getAttribute("class") ?? "").split(" ").includes(selector.slice(1));
    return this.tag === selector;
  }
  querySelectorAll(selector: string) {
    return this.elements.filter((node) => node.matches(selector));
  }
  querySelector(selector: string) {
    return this.querySelectorAll(selector)[0] ?? null;
  }
  contains(other: unknown) {
    return this.elements.includes(other as Node_);
  }
  focus() {
    this.page.activeElement = this;
  }
  click() {
    this.onclick?.({ currentTarget: this, target: this, button: 0 });
  }
}

export interface Options {
  url?: string;
  framed?: boolean;
  languages?: string[];
  dark?: boolean;
  stored?: Record<string, string>;
}

/** Installs the page's globals and returns the handles a test drives it with. */
export function openPage(options: Options = {}) {
  const g = globalThis as any;
  const meta: Record<string, string> = { "21id-portal": "https://portal.test", "21id-issuer": "https://issuer.test" };
  const state = { activeElement: null as Node_ | null };
  const node = (tag: string) => new Node_(tag, state);
  const body = node("body");
  for (const id of ["top", "view", "foot"]) {
    const part = node("div");
    part.setAttribute("id", id);
    body.append(part);
  }
  const root = node("html");
  const document = {
    documentElement: Object.assign(root, { lang: "" }),
    title: "",
    get activeElement() {
      return state.activeElement;
    },
    createElement: node,
    createElementNS: (_: string, tag: string) => node(tag),
    querySelector: (selector: string) => ({ content: meta[/name="([^"]+)"/.exec(selector)![1]!] }),
    getElementById: (id: string) => body.elements.find((each) => each.getAttribute("id") === id) ?? null,
  };
  const window: any = new EventTarget();
  window.parent = options.framed ? {} : window;
  const scheme = Object.assign(new EventTarget(), { matches: options.dark ?? false });
  const location: any = { left: "", replaced: "", hash: "", assign: (url: string) => (location.left = url), replace: (url: string) => (location.replaced = url) };
  const go = (url: string) => {
    const u = new URL(url);
    Object.assign(location, { href: u.href, origin: u.origin, hostname: u.hostname, pathname: u.pathname, search: u.search });
  };
  go(options.url ?? "https://21app.uz/");
  const localStorage = memoryStorage();
  for (const [key, value] of Object.entries(options.stored ?? {})) localStorage.setItem(key, value);
  const navigator = { languages: options.languages ?? ["en-GB"], onLine: true, userActivation: { isActive: false } };
  const sessionStorage = memoryStorage();
  const history = { replaceState: (_: unknown, __: string, to: string) => go(new URL(to, location.href).href) };
  const globals = { window, document, location, localStorage, sessionStorage, history, navigator, matchMedia: () => scheme };
  const kept = Object.entries(globals).map(([name]) => [name, Object.getOwnPropertyDescriptor(g, name)] as const);
  for (const [name, value] of Object.entries(globals)) Object.defineProperty(g, name, { value, configurable: true, writable: true });

  const all = () => body.elements;
  return {
    window,
    location,
    navigator,
    scheme,
    localStorage,
    sessionStorage,
    document,
    all,
    text: (id?: string) => (id ? document.getElementById(id)!.textContent : body.textContent),
    byId: (id: string) => document.getElementById(id)!,
    buttons: (text: string) => all().filter((each) => each.tag === "button" && (each.textContent === text || each.getAttribute("aria-label") === text)),
    links: () => all().filter((each) => each.tag === "a"),
    close() {
      for (const [name, descriptor] of kept) {
        if (descriptor) Object.defineProperty(g, name, descriptor);
        else delete g[name];
      }
    },
  };
}
