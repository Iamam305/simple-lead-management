"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signIn, signUp } from "./actions";

export function AuthForm({ setup }: { setup: boolean }) {
  const [state, action, pending] = useActionState(setup ? signUp : signIn, { error: "" });
  const [email, setEmail] = useState("");
  return <form action={action} className="auth-form">
    <div className="form-label">
      <label htmlFor="auth-email">Email</label>
      <Input id="auth-email" name="email" type="email" value={email} onChange={event => setEmail(event.target.value)} required
        autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={254}
        aria-invalid={state.field === "email" || undefined} aria-describedby={state.field === "email" ? "auth-error" : undefined} />
    </div>
    <div className="form-label">
      <label htmlFor="auth-password">Password</label>
      <Input id="auth-password" name="password" type="password" required autoComplete={setup ? "new-password" : "current-password"}
        minLength={setup ? 15 : undefined} maxLength={256} aria-invalid={state.field === "password" || undefined}
        aria-describedby={setup ? state.field === "password" ? "password-hint auth-error" : "password-hint" : undefined} />
      {setup && <span className="auth-hint" id="password-hint">Use at least 15 characters.</span>}
    </div>
    {setup && <div className="form-label">
      <label htmlFor="auth-setup-code">Setup code</label>
      <Input id="auth-setup-code" name="setupCode" type="password" required autoComplete="off" spellCheck={false} maxLength={256}
        aria-invalid={state.field === "setupCode" || undefined} aria-describedby={state.field === "setupCode" ? "setup-hint auth-error" : "setup-hint"} />
      <span className="auth-hint" id="setup-hint">Use the private code from your server settings.</span>
    </div>}
    {state.error && <p className="inline-error" id="auth-error" role="alert">{state.error}</p>}
    <Button type="submit" disabled={pending}>
      {setup ? pending ? "Creating account…" : "Create account" : pending ? "Signing in…" : "Sign in"}
    </Button>
  </form>;
}
