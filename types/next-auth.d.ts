import type { UserRole } from "@prisma/client";
import type { DefaultSession } from "next-auth";
import "next-auth/jwt";

interface UserFields {
  id: string;
  role: UserRole;
  isTwoFactorEnabled: boolean;
  isOAuth: boolean;
}

export type User = UserFields & NonNullable<DefaultSession["user"]>;

declare module "next-auth" {
  interface Session {
    user: User;
  }
}

declare module "next-auth/jwt" {
  interface JWT extends Omit<UserFields, "id"> {
    sessionVersion: number;
  }
}
