"use server";

import bcrypt from "bcryptjs";

import { clearAttempts } from "@/lib/attempts";
import { db } from "@/lib/db";
import { hashToken } from "@/lib/tokens";
import { NewPasswordSchema } from "@/schemas";

export async function newPassword(values: unknown, token?: string | null): Promise<{ error?: string; success?: string }> {
  const fields = NewPasswordSchema.safeParse(values);
  if (!fields.success) return { error: "Please check the fields." };
  if (typeof token !== "string") return { error: "This link is not complete." };
  const password = await bcrypt.hash(fields.data.password, 10);

  const email = await db.$transaction(async (tx) => {
    const found = await tx.passwordResetToken.findUnique({ where: { token: hashToken(token) }, include: { user: true } });
    if (!found || found.expires < new Date()) return null;
    // Only one of two parallel requests deletes the row and may continue.
    const { count } = await tx.passwordResetToken.deleteMany({ where: { id: found.id } });
    if (count !== 1) return null;
    // Older links must not undo the new password or move the account to another address.
    await tx.passwordResetToken.deleteMany({ where: { userId: found.userId } });
    await tx.verificationToken.deleteMany({ where: { userId: found.userId } });
    await tx.user.update({
      where: { id: found.userId },
      data: {
        password,
        sessionVersion: { increment: 1 },
        // The link came by email, so the address is confirmed too.
        emailVerified: found.user.emailVerified ?? new Date(),
      },
    });
    return found.user.email;
  });
  if (!email) return { error: "This link was already used or is too old. Ask for a new one." };
  await clearAttempts(`login:${email}`);
  return { success: "Password changed. You can sign in now." };
}
