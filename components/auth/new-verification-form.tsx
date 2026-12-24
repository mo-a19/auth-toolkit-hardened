"use client";

import { useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";

import { newVerification } from "@/actions/new-verification";
import CardWrapper from "@/components/auth/card-wrapper";
import FormError from "@/components/form-error";
import FormSuccess from "@/components/form-success";
import { Button } from "@/components/ui/button";

// A button, because mail programs open links by themselves to check them. Opening alone must not
// use up the link or confirm an address.
const NewVerificationForm = () => {
  const token = useSearchParams().get("token");
  const [answer, setAnswer] = useState<{ error?: string; success?: string }>({});
  const [isPending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      try {
        setAnswer(await newVerification(token));
      } catch {
        setAnswer({ error: "Something went wrong. Please try again." });
      }
    });

  return (
    <CardWrapper
      headerLabel="Confirm your email"
      backButtonLabel="Back to login"
      backButtonHref="/auth/login"
    >
      <div className="space-y-4">
        <FormError message={token ? answer.error : "This link is not complete."} />
        <FormSuccess message={answer.success} />
        {token && !answer.success && (
          <Button className="w-full hover:bg-sky-400" disabled={isPending} onClick={confirm}>
            Confirm my email
          </Button>
        )}
      </div>
    </CardWrapper>
  );
};

export default NewVerificationForm;
