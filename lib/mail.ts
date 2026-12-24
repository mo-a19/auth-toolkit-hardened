import { Resend } from "resend";

const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");

/** Without RESEND_API_KEY the email is printed in the terminal, but never on a real server. */
async function send(to: string, subject: string, text: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV === "production" && process.env.EMAIL_TO_CONSOLE !== "true") {
      throw new Error("Email is not set up: set RESEND_API_KEY and EMAIL_FROM.");
    }
    console.info(`\n[email to ${to}] ${subject}\n${text}\n`);
    return;
  }
  const { error } = await new Resend(key).emails.send({
    from: process.env.EMAIL_FROM || "onboarding@resend.dev",
    to,
    subject,
    text,
  });
  // Resend reports a failure as a value, not as an exception.
  if (error) throw new Error(`Email was not sent: ${error.message}`);
}

export const sendTwoFactorEmail = (to: string, code: string) =>
  send(to, "Your sign-in code", `Your code is ${code}. It works for 5 minutes.\n\nIf you did not sign in, somebody knows your password: change it.`);

export const sendPasswordResetEmail = (to: string, token: string) =>
  send(to, "Reset your password", `Choose a new password (works for 1 hour):\n${appUrl()}/auth/new-password?token=${token}\n\nIf you did not ask for this, ignore this email.`);

export const sendVerificationEmail = (to: string, token: string) =>
  send(to, "Confirm your email", `Confirm this address (works for 1 hour):\n${appUrl()}/auth/new-verification?token=${token}\n\nIf you did not ask for this, ignore this email.`);

export const sendAccountExistsEmail = (to: string) =>
  send(to, "You already have an account", `Somebody tried to register with this address, but it already has an account.\nSign in: ${appUrl()}/auth/login\nForgot the password: ${appUrl()}/auth/reset`);
