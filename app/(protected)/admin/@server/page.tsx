import { UserRole } from "@prisma/client";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { currentRole } from "@/lib/auth";
import { db } from "@/lib/db";
import RoleTable from "../_components/role-table";

// Checked on the server: for other people the list never leaves it.
export default async function AdminUsers() {
  if ((await currentRole()) !== UserRole.ADMIN) return null;
  const users = await db.user.findMany({
    select: { id: true, name: true, email: true, role: true },
    orderBy: { email: "asc" },
    take: 100,
  });

  return (
    <Card className="w-full max-w-xl shadow-sm">
      <CardHeader>
        <h2 className="text-center text-2xl font-semibold">Users</h2>
      </CardHeader>
      <CardContent>
        <RoleTable users={users} />
      </CardContent>
    </Card>
  );
}
