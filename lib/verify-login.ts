import bcrypt from "bcryptjs";
import type { User } from "@prisma/client";

import { getUserByEmail } from "@/data/user";
import { clearAttempts, mayEmail, takeAttempt } from "@/lib/attempts";
import { db } from "@/lib/db";
import { sendTwoFactorEmail, sendVerificationEmail } from "@/lib/mail";
import { createTwoFactorCode, createVerificationToken, spendTwoFactorCode } from "@/lib/tokens";
import { LoginSchema } from "@/schemas";

export type LoginProblem = "invalid" | "too-many" | "unverified" | "code-sent" | "wrong-code" | "email-limit";
type Result = { user: User } | { problem: LoginProblem };

// Compared when the account does not exist, so the answer takes equally long.
const DUMMY_HASH = bcrypt.hashSync("no such account", 10);

/**
 * The only way to sign in with a password. Auth.js calls it for the form and for its own API, so
 * no step can be skipped. Nothing is sent or revealed before the password is right.
 */
export async function verifyLogin(input: unknown): Promise<Result> {
  const fields = LoginSchema.safeParse(input);
  if (!fields.success) return { problem: "invalid" };
  const { email, password, code } = fields.data;

  const attempts = `login:${email}`;
  if (!(await takeAttempt(attempts, 10, 15))) return { problem: "too-many" };

  const user = await getUserByEmail(email);
  const passwordIsRight = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
  if (!user?.password || !passwordIsRight) return { problem: "invalid" };

  if (!user.emailVerified) {
    if (!(await mayEmail(email))) return { problem: "email-limit" };
    await sendVerificationEmail(email, await createVerificationToken(user.id, email, user.password));
    return { problem: "unverified" };
  }

  if (user.isTwoFactorEnabled) {
    if (!code) {
      if (!(await mayEmail(email))) return { problem: "email-limit" };
      await sendTwoFactorEmail(email, await createTwoFactorCode(user.id));
      return { problem: "code-sent" };
    }
    if (!(await spendTwoFactorCode(user.id, code))) return { problem: "wrong-code" };
  }

  await clearAttempts(attempts);
  return { user: await db.user.findUniqueOrThrow({ where: { id: user.id } }) };
}
