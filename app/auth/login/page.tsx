import LoginForm from "@/components/auth/login-form";
import { enabledProviders } from "@/lib/oauth";

export const metadata = {
  title: "Login",
};


export default function LoginPage() {
  return <LoginForm providers={enabledProviders()} />;
}
