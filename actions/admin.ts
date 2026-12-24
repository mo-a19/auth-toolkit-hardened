"use server";

import { Prisma, UserRole } from "@prisma/client";
import { revalidatePath } from "next/cache";

import { currentRole } from "@/lib/auth";
import { db } from "@/lib/db";

export const admin = async () => {
  const role = await currentRole();
  return role === UserRole.ADMIN ? { success: "Allowed Server Action!" } : { error: "Forbidden Server Action!" };
};

/** Only an admin gives or takes the admin role, and one admin always stays. */
export async function setRole(userId: string, role: UserRole): Promise<{ error?: string; success?: string }> {
  if ((await currentRole()) !== UserRole.ADMIN) return { error: "Only an admin can do this." };
  if (typeof userId !== "string" || !Object.values(UserRole).includes(role)) return { error: "Unknown role." };

  try {
    const error = await db.$transaction(
      async (tx) => {
        const user = await tx.user.findUnique({ where: { id: userId } });
        if (!user) return "This user does not exist.";
        if (user.role === UserRole.ADMIN && role !== UserRole.ADMIN) {
          if ((await tx.user.count({ where: { role: UserRole.ADMIN } })) <= 1) return "The last admin must stay an admin.";
        }
        await tx.user.update({ where: { id: userId }, data: { role } });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
    if (error) return { error };
  } catch (error) {
    // Two admins changed roles at the same moment; the database allowed only one of them.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return { error: "Somebody else changed a role just now. Please try again." };
    }
    throw error;
  }
  revalidatePath("/admin");
  return { success: "Role changed." };
}
