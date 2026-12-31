/** Made-up apps and a student, shared by the preview server and the tests. */
import type { App } from "../public/apps.ts";

export const CLIENT_ID = "00000000-0000-4000-8000-000000000021";
export const STUDENT = "Аружан Тестова";

const square = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><path fill="#0c8ce9" d="M0 0h8v8H0z"/><path fill="#fff" d="M2 2h4v4H2z"/></svg>');
const example = (id: string, name: string, description: string, over: Partial<App> = {}): App => ({
  id, name, description, icon_url: "", author: null, has_mini: false, mini_slug: null, open_url: `https://example.org/${id}`, sign_in: "site", widgets: 0, ...over,
});
const mini = (slug: string): Partial<App> => ({ has_mini: true, mini_slug: slug, sign_in: "direct" });

export const APPS: App[] = [
  example("rooms", "Пример: переговорки", "Показывает свободные переговорные комнаты и бронирует их на ближайший час.", { ...mini("demo-rooms"), icon_url: square, author: "demoanna" }),
  example("chess", "Example Chess", "Play a game with a peer during a break.", { ...mini("demo-chess"), author: "demobek" }),
  example("wiki", "Пример: база знаний", "Конспекты и разборы проектов.", { icon_url: "/no-such-icon.png" }),
  example("print", "Example Print", "Send a file to the campus printer.", { sign_in: "direct", icon_url: square }),
  example("long", "Пример: очень длинное название приложения и ОдноСловоБезПробеловДлиннееСтрокиТут", "Длинное описание. ".repeat(30).trim(), { ...mini("demo-long"), author: "demo-a-very-long-nickname" }),
  example("lost", "O‘yinchoq misol", "Kampusda yo‘qolgan buyumlar ro‘yxati."),
  example("club", "Намуна: клуби китоб", "Рӯйхати китобҳо ва вохӯриҳо."),
];
