"use server";

import { AuthError, CredentialsSignin } from "next-auth";

import { signIn } from "@/auth";
import type { LoginProblem } from "@/lib/verify-login";
import { DEFAULT_LOGIN_REDIRECT } from "@/routes";

type Answer = { error?: string; success?: string; twoFactor?: boolean };

const ANSWERS: Record<LoginProblem, Answer> = {
  invalid: { error: "Wrong email or password." },
  "too-many": { error: "Too many attempts. Try again in 15 minutes." },
  "email-limit": { error: "Too many emails were sent to this address. Try again in an hour." },
  unverified: { success: "Confirm your email first. We sent you a new link." },
  "code-sent": { twoFactor: true, success: "We sent a code to your email." },
  "wrong-code": { twoFactor: true, error: "Wrong or expired code." },
};

export async function login(
  values: { email: string; password: string; code?: string },
  callbackUrl?: string | null
): Promise<Answer | undefined> {
  try {
    await signIn("credentials", {
      email: String(values.email),
      password: String(values.password),
      ...(values.code ? { code: String(values.code) } : {}),
      redirectTo: callbackUrl ? String(callbackUrl) : DEFAULT_LOGIN_REDIRECT,
    });
  } catch (error) {
    if (error instanceof CredentialsSignin) {
      return ANSWERS[error.code as LoginProblem] ?? ANSWERS.invalid;
    }
    if (error instanceof AuthError) return { error: "Sign-in failed. Please try again." };
    throw error; // Next.js uses an exception for the redirect
  }
}
