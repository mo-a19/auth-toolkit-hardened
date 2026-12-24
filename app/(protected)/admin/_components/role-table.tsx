"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import type { UserRole } from "@prisma/client";

import { setRole } from "@/actions/admin";
import { Button } from "@/components/ui/button";

type Row = { id: string; name: string | null; email: string | null; role: UserRole };

const RoleTable = ({ users }: { users: Row[] }) => {
  const [isPending, startTransition] = useTransition();

  const change = (user: Row) =>
    startTransition(async () => {
      const answer = await setRole(user.id, user.role === "ADMIN" ? "USER" : "ADMIN");
      if (answer.error) toast.error(answer.error);
      else toast.success(answer.success);
    });

  return (
    <ul className="space-y-2">
      {users.map((user) => (
        <li key={user.id} className="flex items-center justify-between gap-4 rounded-lg border p-3 text-sm">
          <span className="min-w-0">
            <span className="block truncate font-medium">{user.name}</span>
            <span className="block truncate text-muted-foreground">{user.email}</span>
          </span>
          <Button variant="outline" size="sm" disabled={isPending} onClick={() => change(user)}>
            {user.role === "ADMIN" ? "Remove admin" : "Make admin"}
          </Button>
        </li>
      ))}
    </ul>
  );
};

export default RoleTable;
