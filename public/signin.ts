import { signIn, type SignInOptions } from "@21id/app/client";

/**
 * Optional sign-in. The page needs only a name to show: the tokens are dropped at once, and the
 * name lives as long as the tab, because campus computers are shared.
 */
const KEY = "directory:name";
type Options = Pick<SignInOptions, "clientId" | "issuer">;

/** Name from the ID token, which came straight from the token endpoint. For display only. */
export function nameOf(idToken: string | undefined): string | null {
  try {
    const bytes = Uint8Array.from(atob(idToken!.split(".")[1]!.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
    const claims = JSON.parse(new TextDecoder().decode(bytes));
    return [claims.given_name, claims.family_name].filter(Boolean).join(" ") || claims.preferred_username || null;
  } catch {
    return null;
  }
}

export function storedName(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** Leaves for 21ID; throws when the browser cannot start sign-in. */
export async function startSignIn(options: Options): Promise<void> {
  await signIn({ ...options, scope: "openid profile" });
}

export type SignInResult = { name: string } | { problem: "cancelled" | "failed" };

/** Finishes the return from 21ID; null on an ordinary visit. */
export async function finishSignIn(options: Options): Promise<SignInResult | null> {
  const query = new URLSearchParams(location.search);
  if (!query.has("code") && !query.has("error")) return null;
  try {
    const name = nameOf((await signIn(options))?.idToken);
    if (!name) return { problem: "failed" };
    sessionStorage.setItem(KEY, name);
    return { name };
  } catch (error) {
    // The SDK names the refusal only after it matched the state of this tab.
    return { problem: (error as Error).message === "Sign-in failed: access_denied" ? "cancelled" : "failed" };
  }
}

export const signOut = () => sessionStorage.removeItem(KEY);
