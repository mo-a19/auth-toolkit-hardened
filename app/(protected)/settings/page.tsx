"use client";

import * as z from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTransition, useState } from "react";
import { unstable_rethrow } from "next/navigation";
import { useSession } from "next-auth/react";
import { RiUserSettingsLine } from "react-icons/ri";

import { useCurrentUser } from "@/hooks/use-current-user";
import { useIsClient } from "@/hooks/use-is-client";
import Spinner from "@/components/spinner";
import { SettingsSchema } from "@/schemas";
import { settings } from "@/actions/settings";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import {
  Form,
  FormField,
  FormControl,
  FormItem,
  FormLabel,
  FormDescription,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/password-input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import FormError from "@/components/form-error";
import FormSuccess from "@/components/form-success";

export default function SettingsPage() {
  const user = useCurrentUser();

  const { update } = useSession();

  const [error, setError] = useState<string | undefined>();
  const [success, setSuccess] = useState<string | undefined>();

  const [isPending, startTransition] = useTransition();

  const isClient = useIsClient();

  const form = useForm<z.input<typeof SettingsSchema>, unknown, z.output<typeof SettingsSchema>>({
    resolver: zodResolver(SettingsSchema),
    defaultValues: {
      password: "",
      newPassword: "",
      newPasswordConfirmation: "",
      name: user?.name || undefined,
      email: user?.email || undefined,
      isTwoFactorEnabled: user?.isTwoFactorEnabled ?? false,
    },
  });

  const onSubmit = (values: z.infer<typeof SettingsSchema>) => {
    setError(undefined);
    setSuccess(undefined);
    startTransition(async () => {
      try {
        const data = await settings(values);
        setError(data.error);
        setSuccess(data.success);
        if (data.success) {
          form.resetField("password");
          await update();
        }
      } catch (error) {
        unstable_rethrow(error); // the redirect after a new password
        setError("Something went wrong. Please try again.");
      }
    });
  };

  if (!isClient) return <Spinner />;

  return (
    <Card className="w-auto shadow-sm">
      <CardHeader className="flex-row items-center justify-center font-semibold gap-x-3">
        <RiUserSettingsLine className="text-sky-400 text-3xl" />

        <p className="text-2xl">Settings</p>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form
            className="space-y-6"
            onSubmit={form.handleSubmit(onSubmit)}
          >
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder="Your Name"
                        disabled={isPending}
                        type="text"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {user?.isOAuth === false && (
                <>
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            value={field.value as string}
                            placeholder="your.email@example.com"
                            type="email"
                            disabled={isPending}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Current Password</FormLabel>
                        <FormControl>
                          <PasswordInput
                            {...field}
                            value={field.value as string}
                            placeholder="******"
                            type="password"
                            disabled={isPending}
                          />
                        </FormControl>
                        <FormDescription>
                          Needed to change your email, password or two factor setting.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="newPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>New Password</FormLabel>
                        <FormControl>
                          <PasswordInput
                            {...field}
                            value={field.value as string}
                            placeholder="******"
                            type="password"
                            disabled={isPending}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="newPasswordConfirmation"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>New Password Confirmation</FormLabel>
                        <FormControl>
                          <PasswordInput
                            {...field}
                            value={field.value as string}
                            placeholder="******"
                            type="password"
                            disabled={isPending}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              )}

              {user?.isOAuth === false && (
                <FormField
                  control={form.control}
                  name="isTwoFactorEnabled"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm gap-x-2">
                      <div className="space-y-0.5">
                        <FormLabel>Two Factor Authentication</FormLabel>
                        <FormDescription>
                          Ask for a code from your email at every sign-in.
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          aria-label="Two Factor Authentication"
                          disabled={isPending}
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>
            {error && <FormError message={error} />}
            {success && <FormSuccess message={success} />}
            <Button
              disabled={isPending}
              type="submit"
              className="w-full hover:bg-sky-400"
            >
              Save
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
