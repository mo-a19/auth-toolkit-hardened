import { db } from "@/lib/db";

/** Counts one attempt and says if it is still allowed. One statement, so parallel calls all count. */
export async function takeAttempt(key: string, limit: number, minutes: number) {
  const resetAt = new Date(Date.now() + minutes * 60_000);
  const now = new Date();
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "Attempt" ("key", "count", "resetAt") VALUES (${key}, 1, ${resetAt})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "Attempt"."resetAt" <= ${now} THEN 1 ELSE "Attempt"."count" + 1 END,
      "resetAt" = CASE WHEN "Attempt"."resetAt" <= ${now} THEN ${resetAt} ELSE "Attempt"."resetAt" END
    RETURNING "count"`;
  return rows[0].count <= limit;
}

export const clearAttempts = (key: string) => db.attempt.deleteMany({ where: { key } });

/** At most 5 emails an hour to one address, so nobody can use the app to flood an inbox. */
export const mayEmail = (email: string) => takeAttempt(`email:${email}`, 5, 60);
