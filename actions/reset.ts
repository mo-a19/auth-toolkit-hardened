"use server";

import { getUserByEmail } from "@/data/user";
import { mayEmail } from "@/lib/attempts";
import { sendPasswordResetEmail } from "@/lib/mail";
import { createPasswordResetToken } from "@/lib/tokens";
import { ResetSchema } from "@/schemas";

export async function reset(values: unknown): Promise<{ error?: string; success?: string }> {
  const fields = ResetSchema.safeParse(values);
  if (!fields.success) return { error: "Please enter a valid email." };
  const { email } = fields.data;

  if (!(await mayEmail(email))) return { error: "Too many emails were sent to this address. Try again in an hour." };
  const user = await getUserByEmail(email);
  // Accounts from Google or GitHub have no password to reset.
  if (user?.password) {
    try {
      await sendPasswordResetEmail(email, await createPasswordResetToken(user.id));
    } catch (error) {
      console.error(error);
    }
  }
  return { success: "If this address has an account, a link is on its way." };
}
