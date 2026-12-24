import type { JWT } from "next-auth/jwt";

import { db } from "@/lib/db";

/**
 * Runs on every request, so a changed role counts at once. Null ends the session: the account is
 * gone, or its password changed since the sign-in. `signedInAs` is set only during a sign-in.
 */
export async function refreshToken(token: JWT, signedInAs?: string): Promise<JWT | null> {
  const id = signedInAs ?? token.sub;
  if (!id) return null;
  const user = await db.user.findUnique({ where: { id }, include: { accounts: { take: 1 } } });
  if (!user) return null;
  if (!signedInAs && token.sessionVersion !== user.sessionVersion) return null;

  return {
    ...token,
    sub: user.id,
    sessionVersion: user.sessionVersion,
    name: user.name,
    email: user.email,
    role: user.role,
    isTwoFactorEnabled: user.isTwoFactorEnabled,
    isOAuth: !user.password && user.accounts.length > 0,
  };
}
