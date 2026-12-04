import { redirect } from "next/navigation";
import { ShopIcon } from "@/components/icons";
import { Card } from "@/components/ui/card";
import { hasOwner, isAuthenticated } from "@/lib/auth";
import { AuthForm } from "./auth-form";

export const dynamic = "force-dynamic";

export default async function SignInPage() {
  if (await isAuthenticated()) redirect("/");
  const setup = !(await hasOwner());
  return <main className="auth-page">
    <Card className="auth-card">
      <div className="auth-brand"><span className="brand-mark"><ShopIcon aria-hidden="true" /></span> Fieldwork</div>
      <h1>{setup ? "Create your account" : "Sign in"}</h1>
      <AuthForm setup={setup} />
    </Card>
  </main>;
}
