import RegisterForm from "@/components/auth/register-form";
import { enabledProviders } from "@/lib/oauth";

export const metadata = {
  title: "Register",
};


export default function RegisterPage() {
  return <RegisterForm providers={enabledProviders()} />;
}
