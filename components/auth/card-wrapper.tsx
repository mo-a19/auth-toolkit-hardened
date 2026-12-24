"use client";

import { Card, CardContent, CardHeader, CardFooter } from "../ui/card";
import BackButton from "./back-button";
import Header from "./header";
import Social from "./social";
import type { OAuthProvider } from "@/lib/oauth";

type CardWrapperProps = {
  children: React.ReactNode;
  headerLabel: string;
  backButtonLabel: string;
  backButtonHref: string;
  providers?: OAuthProvider[];
};

const CardWrapper = ({
  children,
  backButtonHref,
  backButtonLabel,
  headerLabel,
  providers = [],
}: CardWrapperProps) => {
  return (
    <Card className="w-full max-w-[400px] shadow-md">
      <CardHeader>
        <Header label={headerLabel} />
      </CardHeader>
      <CardContent>{children}</CardContent>
      {providers.length > 0 && (
        <CardFooter>
          <Social providers={providers} />
        </CardFooter>
      )}
      <CardFooter>
        <BackButton
          label={backButtonLabel}
          href={backButtonHref}
        />
      </CardFooter>
    </Card>
  );
};

export default CardWrapper;
