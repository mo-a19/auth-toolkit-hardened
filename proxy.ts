import { auth } from "@/auth";
import { DEFAULT_LOGIN_REDIRECT, apiAuthPrefix, authRoutes, publicRoutes } from "@/routes";

// Every page and route is private unless routes.ts lists it.
export default auth((req) => {
  const { pathname, search } = req.nextUrl;
  const signedIn = !!req.auth;

  if (pathname === apiAuthPrefix || pathname.startsWith(`${apiAuthPrefix}/`)) return;
  if (authRoutes.includes(pathname)) {
    return signedIn ? Response.redirect(new URL(DEFAULT_LOGIN_REDIRECT, req.nextUrl)) : undefined;
  }
  if (signedIn || publicRoutes.includes(pathname)) return;
  if (pathname.startsWith("/api/")) return Response.json({ error: "Sign in first." }, { status: 401 });

  const login = new URL("/auth/login", req.nextUrl);
  login.searchParams.set("callbackUrl", pathname + search);
  return Response.redirect(login);
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
