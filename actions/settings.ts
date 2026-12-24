"use server";

import bcrypt from "bcryptjs";

import { signOut } from "@/auth";
import { getUserByEmail, getUserById } from "@/data/user";
import { mayEmail, takeAttempt } from "@/lib/attempts";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { sendVerificationEmail } from "@/lib/mail";
import { createVerificationToken } from "@/lib/tokens";
import { SettingsSchema } from "@/schemas";

type Answer = { error?: string; success?: string };

export async function settings(input: unknown): Promise<Answer> {
  const session = await currentUser();
  const user = session && (await getUserById(session.id));
  if (!user) return { error: "Please sign in again." };

  // Only the fields of this schema are used. The role is not one of them.
  const fields = SettingsSchema.safeParse(input);
  if (!fields.success) return { error: fields.error.issues[0].message };
  const { name, email, password, newPassword, isTwoFactorEnabled } = fields.data;

  const changesEmail = !!user.password && !!email && email !== user.email;
  const changesTwoFactor = !!user.password && isTwoFactorEnabled !== undefined && isTwoFactorEnabled !== user.isTwoFactorEnabled;
  const changesPassword = !!user.password && !!newPassword;

  if (changesEmail || changesTwoFactor || changesPassword) {
    if (!password) return { error: "Enter your current password to change your email, password or two-step sign-in." };
    if (!(await takeAttempt(`settings:${user.id}`, 10, 15))) return { error: "Too many attempts. Try again in 15 minutes." };
    if (!(await bcrypt.compare(password, user.password!))) return { error: "The current password is wrong." };
  }

  if (changesPassword) {
    // Links requested earlier, perhaps by somebody else, stop working.
    await db.passwordResetToken.deleteMany({ where: { userId: user.id } });
    await db.verificationToken.deleteMany({ where: { userId: user.id } });
  }

  if (changesEmail) {
    if (!(await mayEmail(email))) return { error: "Too many emails were sent to this address. Try again in an hour." };
    if (await getUserByEmail(email)) return { error: "Another account already uses this address." };
    try {
      await sendVerificationEmail(email, await createVerificationToken(user.id, email));
    } catch (error) {
      console.error(error);
      return { error: "We could not send the email. Nothing was changed." };
    }
  }

  await db.user.update({
    where: { id: user.id },
    data: {
      name,
      ...(changesTwoFactor ? { isTwoFactorEnabled } : {}),
      ...(changesPassword ? { password: await bcrypt.hash(newPassword, 10), sessionVersion: { increment: 1 } } : {}),
    },
  });

  const emailNote = changesEmail ? ` Open the link we sent to ${email} to use the new address.` : "";
  if (changesPassword) {
    // Leaves this function with a redirect; the sign-in page shows what happened.
    await signOut({ redirectTo: `/auth/login?notice=${changesEmail ? "password-email" : "password"}` });
  }
  return { success: `Saved.${emailNote}` };
}
