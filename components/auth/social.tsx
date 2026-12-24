"use client";

import { useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { GrGoogle } from "react-icons/gr";
import { FaGithub } from "react-icons/fa";

import { Button } from "../ui/button";
import type { OAuthProvider } from "@/lib/oauth";
import { DEFAULT_LOGIN_REDIRECT } from "@/routes";

const Social = ({ providers }: { providers: OAuthProvider[] }) => {
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl");

  const onClick = (provider: OAuthProvider) => {
    signIn(provider, { callbackUrl: callbackUrl || DEFAULT_LOGIN_REDIRECT });
  };

  return (
    <div className="flex items-center w-full gap-x-2">
      {providers.map((provider) => (
        <Button
          key={provider}
          size="lg"
          className="w-full text-xl hover:bg-sky-400 hover:text-background"
          variant="outline"
          aria-label={provider === "google" ? "Continue with Google" : "Continue with GitHub"}
          onClick={() => onClick(provider)}
        >
          {provider === "google" ? <GrGoogle /> : <FaGithub />}
        </Button>
      ))}
    </div>
  );
};

export default Social;
