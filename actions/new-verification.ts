"use server";

import { Prisma } from "@prisma/client";

import { db } from "@/lib/db";
import { hashToken } from "@/lib/tokens";

export async function newVerification(token: unknown): Promise<{ error?: string; success?: string }> {
  if (typeof token !== "string" || !token) return { error: "This link is not complete." };
  try {
    const done = await db.$transaction(async (tx) => {
      const found = await tx.verificationToken.findUnique({ where: { token: hashToken(token) } });
      if (!found || found.expires < new Date()) return false;
      const { count } = await tx.verificationToken.deleteMany({ where: { id: found.id } });
      if (count !== 1) return false;
      await tx.verificationToken.deleteMany({ where: { userId: found.userId } });
      await tx.user.update({
        where: { id: found.userId },
        data: { email: found.email, emailVerified: new Date(), ...(found.password ? { password: found.password } : {}) },
      });
      return true;
    });
    return done ? { success: "Your email is confirmed." } : { error: "This link was already used or is too old." };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "Another account already uses this address." };
    }
    throw error;
  }
}
