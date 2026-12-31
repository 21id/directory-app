import { afterAll, beforeAll, expect, test } from "bun:test";
import { join } from "node:path";
import { loadApps } from "../public/apps.ts";
import { finishSignIn, nameOf, signOut, startSignIn, storedName } from "../public/signin.ts";
import { visit } from "./helpers.ts";
import { APPS, CLIENT_ID, STUDENT } from "./data.ts";

// The built site, a public list and a sign-in service that checks PKCE, over HTTP. It runs as its
// own process, so the host code that serves it stays apart from the page's code.
let server: ReturnType<typeof Bun.spawn<"ignore", "pipe", "inherit">>;
let preview: { url: string; apiUrl: string };
beforeAll(async () => {
  server = Bun.spawn([process.execPath, join(import.meta.dir, "preview.ts")], {
    env: { ...process.env, SITE_PORT: "0", API_PORT: "0" },
    stdout: "pipe",
    stderr: "inherit",
  });
  let line = "";
  const decoder = new TextDecoder();
  for await (const chunk of server.stdout) {
    line += decoder.decode(chunk);
    if (line.includes("\n")) break;
  }
  const [url, apiUrl] = line.match(/http:\/\/localhost:\d+/g)!;
  preview = { url: url!, apiUrl: apiUrl! };
}, 30_000);
afterAll(async () => {
  server.kill("SIGTERM");
  await server.exited;
});
const set = (state: Record<string, string>) => fetch(`${preview.apiUrl}/set?${new URLSearchParams(state)}`).then((r) => r.text());

const options = () => ({ clientId: CLIENT_ID, issuer: preview.apiUrl });
const token = (claims: object) => `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.x`;

/** Follows the redirect the way a browser does, back to the site. */
async function signInPage(page: ReturnType<typeof visit>) {
  await startSignIn(options());
  const back = (await fetch(page.left, { redirect: "manual" })).headers.get("location")!;
  page.go(back);
  return back;
}

test("a student signs in, comes back to the same page and keeps only the name", async () => {
  await set({ auth: "ok" });
  const page = visit(preview.url + "/?from=card");
  await signInPage(page);
  expect(await finishSignIn(options())).toEqual({ name: STUDENT });
  expect(storedName()).toBe(STUDENT);
  expect(page.location.search).toBe("?from=card");
  expect(page.storage.all()).toBe(STUDENT);
  signOut();
  expect(storedName()).toBeNull();
});

test("a cancelled sign-in is told apart from a failed one, and the address is clean", async () => {
  const page = visit(preview.url + "/");
  await set({ auth: "cancel" });
  await signInPage(page);
  expect(await finishSignIn(options())).toEqual({ problem: "cancelled" });
  expect(page.location.search).toBe("");
  await set({ auth: "broken" });
  await signInPage(page);
  expect(await finishSignIn(options())).toEqual({ problem: "failed" });
  expect(storedName()).toBeNull();
});

test("a made-up return address signs nobody in", async () => {
  await set({ auth: "ok" });
  for (const query of ["?code=c&state=forged", "?code=c", "?error=access_denied&state=forged"]) {
    const page = visit(preview.url + "/" + query);
    expect(await finishSignIn(options())).toEqual({ problem: "failed" });
    expect(page.location.search).toBe("");
  }
});

test("an ordinary visit is not a return, whatever its query says", async () => {
  const page = visit(preview.url + "/?open=https://evil.example/&redirect=https://evil.example/");
  expect(await finishSignIn(options())).toBeNull();
  expect(page.left).toBe("");
});

test("the shown name: both names, else the login", () => {
  expect(nameOf(token({ given_name: "Аружан", family_name: "Ким", preferred_username: "arujan" }))).toBe("Аружан Ким");
  expect(nameOf(token({ given_name: "Anna" }))).toBe("Anna");
  expect(nameOf(token({ preferred_username: "arujan" }))).toBe("arujan");
  expect(nameOf(token({ sub: "1" }))).toBeNull();
  expect(nameOf(undefined)).toBeNull();
  expect(nameOf("not a token")).toBeNull();
});

test("the list comes over CORS without a session, and a failing API is an error", async () => {
  await set({ api: "ok" });
  expect((await loadApps(preview.apiUrl, "ru")).map((a) => a.id)).toEqual(APPS.map((a) => a.id));
  await set({ api: "error" });
  await expect(loadApps(preview.apiUrl, "ru")).rejects.toThrow();
  await set({ api: "ok" });
});

test("the shipped site has the production addresses and no example data", async () => {
  const source = await Bun.file(join(import.meta.dir, "../public/index.html")).text();
  expect(source).toContain('<meta name="21id-portal" content="https://app.21id.uz" />');
  expect(source).toContain('<meta name="21id-issuer" content="https://auth.21id.uz" />');
  const html = await (await fetch(preview.url + "/", { headers: { accept: "text/html" } })).text();
  const script = html.match(/src="([^"]+\.js)"/)![1]!;
  const bundle = await (await fetch(new URL(script, preview.url))).text();
  expect(bundle).toContain(CLIENT_ID);
  for (const app of APPS) expect(html + bundle).not.toContain(app.name);
});
