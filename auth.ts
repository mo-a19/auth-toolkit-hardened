import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth, { CredentialsSignin } from "next-auth";
import type { Provider } from "next-auth/providers";
import Credentials from "next-auth/providers/credentials";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";

import { db } from "@/lib/db";
import { enabledProviders } from "@/lib/oauth";
import { refreshToken } from "@/lib/session-token";
import { verifyLogin, type LoginProblem } from "@/lib/verify-login";

class LoginError extends CredentialsSignin {
  constructor(public code: LoginProblem) {
    super();
  }
}

const providers: Provider[] = [
  Credentials({
    credentials: { email: {}, password: {}, code: {} },
    async authorize(credentials) {
      const result = await verifyLogin(credentials);
      if ("problem" in result) throw new LoginError(result.problem);
      return result.user;
    },
  }),
];
for (const name of enabledProviders()) {
  const [make, id, secret] =
    name === "google"
      ? [Google, process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET]
      : [GitHub, process.env.GITHUB_CLIENT_ID, process.env.GITHUB_CLIENT_SECRET];
  providers.push(make({ clientId: id, clientSecret: secret }) as Provider);
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db),
  session: { strategy: "jwt" },
  pages: { signIn: "/auth/login", error: "/auth/error" },
  providers,
  events: {
    async linkAccount({ user }) {
      await db.user.update({ where: { id: user.id }, data: { emailVerified: new Date() } });
    },
  },
  callbacks: {
    async jwt({ token, user }) {
      return refreshToken(token, user?.id);
    },
    session({ session, token }) {
      session.user.id = token.sub!;
      session.user.name = token.name;
      session.user.email = token.email!;
      session.user.role = token.role;
      session.user.isTwoFactorEnabled = token.isTwoFactorEnabled;
      session.user.isOAuth = token.isOAuth;
      return session;
    },
  },
});
