import { db } from "@/lib/db";

// Errors are not caught here: a broken database must not look like "no such user".
export const getUserByEmail = (email: string) => db.user.findUnique({ where: { email } });
export const getUserById = (id: string) => db.user.findUnique({ where: { id } });
