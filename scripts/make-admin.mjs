// Makes the first admin: npm run make-admin -- person@example.com
import { PrismaClient } from "@prisma/client";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error("Usage: npm run make-admin -- person@example.com");
  process.exit(1);
}
const db = new PrismaClient();
const { count } = await db.user.updateMany({
  where: { email, emailVerified: { not: null } },
  data: { role: "ADMIN" },
});
await db.$disconnect();
console.info(count ? `${email} is an admin now.` : `No confirmed account uses ${email}.`);
process.exit(count ? 0 : 1);
