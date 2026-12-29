import { matcher, readPublic, type Get } from "./apps.ts";

/** Widgets of the 21ID main screen, shown here with their demo data only. */
export type Size = "small" | "wide" | "large";
export interface WidgetCard {
  id: string;
  key: string;
  app: { id: string; name: string; icon_url: string; slug: string };
  title: string;
  description: string;
  sizes: Size[];
  refresh_seconds: number;
  has_data: boolean;
  frame_url: string;
  scopes: { id: string; title: string; description: string; sensitive: boolean }[];
  demo: unknown;
}

/** `http` is for local runs: a browser refuses such a frame on an https page. */
const isWeb = (text: unknown) => typeof text === "string" && URL.canParse(text) && /^https?:$/.test(new URL(text).protocol);

export function parseWidgets(body: unknown): WidgetCard[] {
  const items = (body as { items?: unknown } | null)?.items;
  if (!Array.isArray(items)) throw new Error("widgets: unexpected answer");
  return (items as WidgetCard[]).filter((widget) => isWeb(widget.frame_url) && widget.sizes?.length);
}

export const loadWidgets = async (portal: string, lang: string, get: Get = fetch) => parseWidgets(await readPublic(`${portal}/api/public/widgets?lang=${lang}`, get));

export function findWidgets(widgets: WidgetCard[], query: string): WidgetCard[] {
  const matches = matcher(query);
  return widgets.filter((widget) => matches(`${widget.title} ${widget.description} ${widget.app.name}`));
}

export interface View {
  size: Size;
  theme: "light" | "dark";
  lang: string;
}

/**
 * Talks to one widget frame. The widget is not trusted: it hears only how to look and its demo
 * data, and may only ask for its app to be opened. `open` decides whether that follows a click.
 */
export function preview(frame: HTMLIFrameElement, widget: WidgetCard, view: View, on: { ready(): void; failed(): void; unsupported(): void; open(): void }, wait = 10_000) {
  let port: MessagePort | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const init = () => port?.postMessage({ type: "21id:widget-init", ...view, demo: true });
  const stop = () => {
    clearTimeout(timer);
    window.removeEventListener("message", receive);
    frame.removeEventListener("load", loaded);
    port?.close();
    port = undefined;
  };
  const fail = () => {
    stop();
    on.failed();
  };
  // Counted from the load, because a frame below the screen has not started yet.
  const loaded = () => {
    if (!port) timer = setTimeout(fail, wait);
  };
  function receive(event: MessageEvent) {
    if (event.source !== frame.contentWindow || event.origin !== "null") return;
    // The wrapper page did not load the widget: this browser cannot keep it closed.
    if (event.data?.type === "21id:widget-unsupported") {
      stop();
      return on.unsupported();
    }
    if (event.data?.type === "21id:widget-gone") return fail();
    if (event.data?.type !== "21id:widget-ready" || port) return;
    clearTimeout(timer);
    const channel = new MessageChannel();
    port = channel.port1;
    port.onmessage = ({ data }) => {
      if (data?.type === "21id:widget-open") on.open();
    };
    // "*" is needed: the frame has no origin to name.
    // nosemgrep: javascript.browser.security.wildcard-postmessage-configuration.wildcard-postmessage-configuration
    frame.contentWindow!.postMessage({ type: "21id:widget-port" }, "*", [channel.port2]);
    init();
    on.ready();
    if (widget.has_data) port.postMessage({ type: "21id:widget-data", data: widget.demo, at: new Date().toISOString() });
  }
  window.addEventListener("message", receive);
  frame.addEventListener("load", loaded);
  return {
    update(next: View) {
      view = next;
      init();
    },
    stop,
  };
}
