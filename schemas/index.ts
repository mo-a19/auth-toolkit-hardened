import * as z from "zod";

const email = z.string().trim().toLowerCase().pipe(z.email("Please enter a valid email address.").max(254));
// bcrypt ignores everything after 72 bytes, so longer passwords are refused.
const newPassword = z
  .string()
  .min(8, "The password needs at least 8 characters.")
  .refine((value) => new TextEncoder().encode(value).length <= 72, "The password is too long.");
const name = z.string().trim().min(1, "Please enter your name.").max(100);
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

const samePassword = {
  message: "The passwords are not the same.",
  path: ["passwordConfirmation"],
};

export const SettingsSchema = z
  .object({
    name,
    email: optional(email),
    isTwoFactorEnabled: z.boolean().optional(),
    password: optional(z.string().max(200)),
    newPassword: optional(newPassword),
    newPasswordConfirmation: optional(z.string()),
  })
  .refine((data) => data.newPassword === data.newPasswordConfirmation, {
    message: samePassword.message,
    path: ["newPasswordConfirmation"],
  });

export const NewPasswordSchema = z
  .object({ password: newPassword, passwordConfirmation: z.string() })
  .refine((data) => data.password === data.passwordConfirmation, samePassword);

export const ResetSchema = z.object({ email });

export const LoginSchema = z.object({
  email,
  password: z.string().min(1, "Please enter your password.").max(200),
  code: optional(z.string().trim().max(10)),
});

export const RegisterSchema = z
  .object({ name, email, password: newPassword, passwordConfirmation: z.string() })
  .refine((data) => data.password === data.passwordConfirmation, samePassword);
