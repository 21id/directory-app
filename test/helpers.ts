/** Storage of a browser tab. */
export function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
    all: () => [...values.values()].join("\n"),
  };
}

/** The address bar and tab storage, as far as sign-in uses them. */
export function visit(url: string) {
  const g = globalThis as any;
  const page = {
    get location() {
      return new URL(g.location.href);
    },
    storage: memoryStorage(),
    /** Where the page was sent to, if it was. */
    left: "",
    go(to: string) {
      const u = new URL(to);
      g.location = { href: u.href, origin: u.origin, pathname: u.pathname, search: u.search, hash: u.hash, assign: (next: string) => (page.left = next) };
    },
  };
  g.sessionStorage = page.storage;
  g.history = { replaceState: (_: unknown, __: string, to: string) => page.go(new URL(to, g.location.href).href) };
  page.go(url);
  return page;
}
