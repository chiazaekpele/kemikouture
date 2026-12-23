import "server-only";
import { db } from "@/lib/db";

// Turns a failed Neon Auth sign-in into what the person should be told, and
// logs the real reason (never the password) so a support question can be
// answered from the server logs.

type AuthError = { status?: number; statusText?: string; code?: string; message?: string } | null | undefined;

export type SignInFailure = "credentials" | "too-many" | "unverified" | "unavailable";

/** Whether an account uses this email, for the support log only (the person is never told). */
export async function accountExists(email: string) {
  const [row] = await db.$queryRaw<{ n: number }[]>`SELECT count(*)::int n FROM neon_auth."user" WHERE lower(email) = ${email.toLowerCase()}`;
  return (row?.n ?? 0) > 0;
}

export function signInFailure(where: string, email: string, error: AuthError, exists?: boolean): SignInFailure {
  const text = `${error?.code ?? ""} ${error?.message ?? ""}`;
  const kind: SignInFailure =
    error?.status === 429 || /too many|rate/i.test(text)
      ? "too-many"
      : /verif/i.test(text)
        ? "unverified"
        : !error || (error.status ?? 0) >= 500 || /fetch|network|timeout/i.test(text)
          ? "unavailable"
          : "credentials";
  const masked = email.replace(/^(.{2}).*(@.*)$/, "$1***$2");
  const account = exists === undefined ? "" : exists ? " [account exists]" : " [NO account with this email]";
  console.warn(`[${where}] sign-in failed for ${masked}${account}: ${kind} (status ${error?.status ?? "none"}, ${error?.code ?? "no code"}: ${error?.message ?? "no message"})`);
  return kind;
}

export const SIGN_IN_MESSAGES: Record<Exclude<SignInFailure, "credentials">, string> = {
  "too-many": "Too many sign-in attempts. Please wait a few minutes and try again.",
  unverified: "This email address needs confirming first. Use “Forgot password?” to get a code and set your password.",
  unavailable: "Sign-in is having trouble right now. Please try again in a minute.",
};

/**
 * Phone keyboards can change what was typed without it looking different:
 * "smart punctuation" turns ' " -- into curly quotes and dashes (once the
 * show-password eye turns the box into a normal text box), and autofill or
 * the keyboard can add a space. When a sign-in fails, the plain-keyboard
 * version of the password is tried as well, if it differs.
 */
export function plainKeyboardPassword(password: string) {
  const plain = password
    .replace(/[\u2018\u2019\u201A\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201E\u2033]/g, '"')
    .replace(/\u2014/g, "--")
    .replace(/\u2013/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u00A0/g, " ")
    .trim();
  return plain !== password ? plain : null;
}
