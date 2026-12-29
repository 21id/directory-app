/** The public app list of 21ID. */
export interface App {
  id: string;
  name: string;
  /** One language, as its owner wrote it. */
  description: string;
  icon_url: string;
  author: string | null;
  has_mini: boolean;
  mini_slug: string | null;
  open_url: string;
  /** `direct`: the address starts the app's own 21ID sign-in. */
  sign_in: "direct" | "site";
  widgets: number;
}

const isHttps = (text: unknown) => {
  if (typeof text !== "string" || !URL.canParse(text)) return false;
  const url = new URL(text);
  return url.protocol === "https:" && !url.username && !url.password;
};

/** Addresses go into links as they are, so only https gets through. */
export function parseApps(body: unknown): App[] {
  const items = (body as { items?: unknown } | null)?.items;
  if (!Array.isArray(items)) throw new Error("apps: unexpected answer");
  return (items as App[]).filter((app) => isHttps(app.open_url)).map((app) => ({ ...app, sign_in: app.sign_in === "direct" ? "direct" : "site" }));
}

export type Get = (url: string, init: RequestInit) => Promise<Response>;

/** A public list of 21ID: no account, no cookies. */
export async function readPublic(url: string, get: Get): Promise<unknown> {
  const response = await get(url, { credentials: "omit", signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.json();
}

export const loadApps = async (portal: string, lang: string, get: Get = fetch) => parseApps(await readPublic(`${portal}/api/public/apps?lang=${lang}`, get));

/** The app gets its own address and nothing else: no token, no student, not even where the visit came from. */
export const linkOf = (app: App) => ({ href: app.open_url, target: "_blank", rel: "noopener noreferrer" });

/** Spelling differences nobody types on purpose: case, ё, the many Uzbek apostrophes. */
const plain = (text: string) => text.toLowerCase().replaceAll("ё", "е").replace(/[‘’ʻʼ`']/g, "");

/** Tells whether a text has every word of the query. */
export function matcher(query: string): (text: string) => boolean {
  const words = plain(query).split(/\s+/).filter(Boolean);
  return (text) => {
    const found = plain(text);
    return words.every((word) => found.includes(word));
  };
}

export function findApps(apps: App[], query: string, miniOnly: boolean): App[] {
  const matches = matcher(query);
  return apps.filter((app) => (!miniOnly || app.has_mini) && matches(`${app.name} ${app.description} ${app.author ?? ""}`));
}
