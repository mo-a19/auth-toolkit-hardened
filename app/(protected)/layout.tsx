import { SessionProvider } from "next-auth/react";

import { redirect } from "next/navigation";

import { auth } from "@/auth";
import Navbar from "./_components/navbar";

export const metadata = {
  title: "Protected Routes",
};

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session) redirect("/auth/login"); // a second check, besides proxy.ts

  return (
    <SessionProvider session={session}>
      <Navbar />

      <div className="flex items-center justify-center mx-4 my-6 lg:mt-20">
        {children}
      </div>
    </SessionProvider>
  );
}
