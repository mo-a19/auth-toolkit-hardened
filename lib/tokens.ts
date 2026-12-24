import { createHash, randomBytes, randomInt } from "node:crypto";

import { db } from "@/lib/db";

const HOUR = 3600_000;

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const newToken = () => randomBytes(32).toString("base64url");

/** With `password`: confirms a new account. Without: changes the email of an account. */
export async function createVerificationToken(userId: string, email: string, password: string | null = null) {
  const token = newToken();
  // Only the newest wish to change the email counts.
  if (!password) await db.verificationToken.deleteMany({ where: { userId, password: null } });
  await db.verificationToken.create({
    data: { userId, email, password, token: hashToken(token), expires: new Date(Date.now() + HOUR) },
  });
  return token;
}

export async function createPasswordResetToken(userId: string) {
  const token = newToken();
  await db.$transaction([
    db.passwordResetToken.deleteMany({ where: { userId } }),
    db.passwordResetToken.create({
      data: { userId, token: hashToken(token), expires: new Date(Date.now() + HOUR) },
    }),
  ]);
  return token;
}

export async function createTwoFactorCode(userId: string) {
  const code = randomInt(100_000, 1_000_000).toString();
  const data = { token: hashToken(userId + code), expires: new Date(Date.now() + 5 * 60_000) };
  await db.twoFactorToken.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  return code;
}

/** True once for a correct code; the code is gone afterwards. */
export async function spendTwoFactorCode(userId: string, code: string) {
  const { count } = await db.twoFactorToken.deleteMany({
    where: { userId, token: hashToken(userId + code), expires: { gt: new Date() } },
  });
  return count === 1;
}
