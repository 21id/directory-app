/**
 * The built site next to a stand-in for 21ID, for tests and `bun run dev`.
 * Every app and student here is made up and never reaches the shipped site.
 */
import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { serveStatic, staticHeaders } from "@21id/host/static.ts";
import { serveWidget } from "@21id/host/widgets.ts";
import { APPS, CLIENT_ID, STUDENT } from "./data.ts";
import type { WidgetCard } from "../public/widgets.ts";

/** The sample widget of the `serverless` repository, and one whose page is missing. */
const widgets = (host: string, ru: boolean): WidgetCard[] => {
  const pulse: WidgetCard = {
    id: "w-pulse",
    key: "pulse",
    app: { id: "rooms", name: "Пример: переговорки", icon_url: "", slug: "demo-rooms" },
    title: ru ? "Пульс кампуса" : "Campus pulse",
    description: ru ? "Сколько людей отметилось сегодня" : "How many people checked in today",
    sizes: ["wide", "small", "large"],
    refresh_seconds: 120,
    has_data: true,
    frame_url: `${host}/_21id/widget/1/pulse`,
    scopes: [{ id: "openid", title: ru ? "Подтвердить, кто вы" : "Confirm who you are", description: "", sensitive: false }],
    demo: { campus: "Demo campus", today: 42, hours: [2, 5, 9, 14, 12, 8, 4, 3] },
  };
  return [pulse, { ...pulse, id: "w-lost", key: "lost", title: "Example without a page", sizes: ["small"], frame_url: `${host}/_21id/widget/1/lost`, app: { id: "unlisted", name: "Example app", icon_url: "", slug: "x" }, scopes: [] }];
};

const jwt = (claims: object) => `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.x`;

export async function startPreview(ports: { site?: number; api?: number } = {}) {
  const root = join(import.meta.dir, "..");
  const state = { widgets: "ok" as "ok" | "error" | "empty", api: "ok" as "ok" | "error" | "empty" | "slow", auth: "ok" as "ok" | "cancel" | "broken" };
  const temp = await mkdtemp(join(tmpdir(), "directory-"));
  const dir = join(temp, "site");
  const widgetDir = join(temp, "widget");
  const codes = new Map<string, { challenge: string; redirect: string }>();

  const site = Bun.serve({
    port: ports.site ?? 0,
    hostname: "localhost",
    fetch: (request) => serveStatic(join(dir, ".21id", "out"), request, new URL(request.url).pathname, staticHeaders("https://app.21id.uz")),
  });
  const url = `http://localhost:${site.port}`;
  const headers = { "access-control-allow-origin": url, vary: "Origin" };

  const api = Bun.serve({
    port: ports.api ?? 0,
    hostname: "localhost",
    async fetch(request): Promise<Response> {
      const { pathname, searchParams: query } = new URL(request.url);
      if (pathname === "/api/public/apps") {
        if (state.api === "slow") await Bun.sleep(5000);
        if (state.api === "error") return Response.json({ code: "unavailable" }, { status: 503, headers });
        return Response.json({ items: state.api === "empty" ? [] : APPS }, { headers });
      }
      if (pathname === "/api/public/widgets") {
        if (state.widgets === "error") return Response.json({ code: "unavailable" }, { status: 503, headers });
        return Response.json({ items: state.widgets === "empty" ? [] : widgets(apiUrl, query.get("lang") === "ru") }, { headers });
      }
      // The frame of the real apps host, with its policies.
      if (pathname.startsWith("/_21id/"))
        return serveWidget(request, pathname, `localhost:${api.port}`, { ancestors: [url], version: () => join(widgetDir, ".21id", "out") }, false);
      // `/set?api=error&auth=cancel` switches the preview between its states.
      if (pathname === "/set") return Response.json(Object.assign(state, Object.fromEntries(query)));
      if (pathname === "/oauth2/auth") {
        const redirect = query.get("redirect_uri");
        if (redirect !== url + "/" || query.get("client_id") !== CLIENT_ID || query.get("code_challenge_method") !== "S256") return new Response("invalid_request", { status: 400 });
        const back = new URL(redirect);
        if (state.auth === "cancel") back.searchParams.set("error", "access_denied");
        else {
          const code = crypto.randomUUID();
          codes.set(code, { challenge: query.get("code_challenge")!, redirect });
          back.searchParams.set("code", code);
        }
        back.searchParams.set("state", query.get("state")!);
        return Response.redirect(back.href, 302);
      }
      if (pathname === "/oauth2/token" && request.method === "POST") {
        const form = new URLSearchParams(await request.text());
        const code = codes.get(form.get("code")!);
        codes.delete(form.get("code")!);
        const digest = new Bun.CryptoHasher("sha256").update(form.get("code_verifier") ?? "").digest("base64url");
        if (state.auth === "broken" || !code || code.challenge !== digest || code.redirect !== form.get("redirect_uri")) return Response.json({ error: "invalid_grant" }, { status: 400, headers });
        const [given_name, family_name] = STUDENT.split(" ");
        return Response.json({ access_token: "preview-access-token", id_token: jwt({ sub: "1", given_name, family_name, preferred_username: "demoarujan" }) }, { headers });
      }
      return new Response("Not found", { status: 404 });
    },
  });
  const apiUrl = `http://localhost:${api.port}`;

  // The same build an operator deploys, linked to a made-up app and pointed at the stand-in.
  await cp(join(root, "public"), join(dir, "public"), { recursive: true });
  await Bun.write(join(dir, "21id.json"), JSON.stringify({ ...(await Bun.file(join(root, "21id.json")).json()), appId: CLIENT_ID }));
  const page = Bun.file(join(dir, "public", "index.html"));
  await Bun.write(page, (await page.text()).replace("https://app.21id.uz", apiUrl).replace("https://auth.21id.uz", apiUrl));
  const cli = join(root, "../serverless/packages/cli/src/bin.ts");
  await cp(join(root, "../serverless/examples/widget"), widgetDir, { recursive: true, filter: (path) => !/[\\/](node_modules|\.21id)$/.test(path) });
  const failed = [dir, widgetDir].map((folder) => Bun.spawnSync([process.execPath, cli, "build", "--dir", folder], { stderr: "pipe" })).find((build) => !build.success);

  const stop = async () => {
    site.stop(true);
    api.stop(true);
    await rm(temp, { recursive: true, force: true });
  };
  if (failed) {
    await stop();
    throw new Error(`The build failed: ${failed.stderr}`);
  }
  return Object.assign(state, { url, apiUrl, stop });
}
export type Preview = Awaited<ReturnType<typeof startPreview>>;

if (import.meta.main) {
  const preview = await startPreview({ site: Number(process.env.SITE_PORT ?? 4331), api: Number(process.env.API_PORT ?? 4332) });
  console.log(`${preview.url}, example data. States: ${preview.apiUrl}/set?api=ok|error|empty|slow&auth=ok|cancel|broken&widgets=ok|empty|error`);
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => void preview.stop().then(() => process.exit()));
}
