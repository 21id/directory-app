/** Apps opened from this browser, newest first. Only ids are kept, and nothing is sent anywhere. */
const KEY = "directory:recent";
const LIMIT = 6;

export function recentApps(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function rememberApp(id: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify([id, ...recentApps().filter((other) => other !== id)].slice(0, LIMIT)));
  } catch {
    // Without storage there is simply no recent row.
  }
}

export function clearRecent() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was stored either.
  }
}
