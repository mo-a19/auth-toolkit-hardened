export type OAuthProvider = "google" | "github";

/** The providers that have keys. Only these get a button. */
export function enabledProviders(): OAuthProvider[] {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET } = process.env;
  const list: OAuthProvider[] = [];
  if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET) list.push("google");
  if (GITHUB_CLIENT_ID && GITHUB_CLIENT_SECRET) list.push("github");
  return list;
}
