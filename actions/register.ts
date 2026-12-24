"use server";

import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";

import { getUserByEmail } from "@/data/user";
import { mayEmail } from "@/lib/attempts";
import { db } from "@/lib/db";
import { sendAccountExistsEmail, sendVerificationEmail } from "@/lib/mail";
import { createVerificationToken } from "@/lib/tokens";
import { RegisterSchema } from "@/schemas";

// The same answer for new and known addresses, so nobody can test who has an account.
const DONE = { success: "Almost done: open the link we sent to your email." };

export async function register(values: unknown): Promise<{ error?: string; success?: string }> {
  const fields = RegisterSchema.safeParse(values);
  if (!fields.success) return { error: "Please check the fields." };
  const { name, email, password } = fields.data;

  if (!(await mayEmail(email))) return { error: "Too many emails were sent to this address. Try again in an hour." };
  const hash = await bcrypt.hash(password, 10);

  let user = await getUserByEmail(email);
  if (!user) {
    try {
      user = await db.user.create({ data: { name, email, password: hash } });
    } catch (error) {
      // The same form was sent twice at the same moment.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return DONE;
      throw error;
    }
  }

  if (!user.emailVerified) {
    await db.user.updateMany({ where: { id: user.id, emailVerified: null }, data: { name, password: hash } });
  }

  try {
    if (user.emailVerified) await sendAccountExistsEmail(email);
    else await sendVerificationEmail(email, await createVerificationToken(user.id, email, hash));
  } catch (error) {
    console.error(error);
    return { error: "We could not send the email. Please try again later." };
  }
  return DONE;
}
