"use server";

import { redirect } from "next/navigation";
import { allowAuthAttempt, createOwner, endSession, hasOwner, matchesOwner, matchesSetupCode, startSession } from "@/lib/auth";

type State = { error: string; field?: "email" | "password" | "setupCode" };

function readCredentials(form: FormData) {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "").normalize("NFC");
  return { email, password, validEmail: email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) };
}

export async function signIn(_state: State, form: FormData): Promise<State> {
  const { email, password, validEmail } = readCredentials(form);
  const credentialsError = { error: "Enter the email and password for your Fieldwork account." };
  if (!validEmail || !password || Array.from(password).length > 128) return credentialsError;
  try {
    if (!await allowAuthAttempt("signin")) return { error: "Too many sign-in attempts. Try again in 15 minutes." };
    if (!await matchesOwner(email, password)) return credentialsError;
    await startSession("signin");
  } catch {
    return { error: "Sign-in is temporarily unavailable. Try again." };
  }
  redirect("/");
}

export async function signUp(_state: State, form: FormData): Promise<State> {
  const { email, password, validEmail } = readCredentials(form);
  const length = Array.from(password).length;
  const setupCode = String(form.get("setupCode") ?? "");
  if (!validEmail) return { error: "Enter an email address.", field: "email" };
  if (length < 15 || length > 128) return { error: "Use 15 to 128 characters for your password.", field: "password" };
  try {
    if (await hasOwner()) return { error: "An account already exists. Reload this page to sign in." };
    if (!await allowAuthAttempt("signup")) return { error: "Too many setup attempts. Try again in 15 minutes." };
    if (setupCode.length > 256 || !matchesSetupCode(setupCode)) return { error: "Enter the setup code from your server settings.", field: "setupCode" };
    if (!await createOwner(email, password)) return { error: "An account already exists. Reload this page to sign in." };
    await startSession("signup");
  } catch {
    return { error: "Account setup is temporarily unavailable. Reload this page and try again." };
  }
  redirect("/");
}

export async function signOut() {
  await endSession();
  redirect("/sign-in");
}
