"use client";

import Link from "next/link";
import { useActionState, useEffect } from "react";
import { PasswordInput } from "@/components/ui/password-input";
import { adminSignInAction, adminSignUpAction, type AdminAuthState } from "@/lib/auth/admin-actions";

export function AdminSignInForm({ signUp = false }: { signUp?: boolean }) {
  const [state, action, pending] = useActionState<AdminAuthState, FormData>(signUp ? adminSignUpAction : adminSignInAction, {});

  useEffect(() => {
    // Full navigation so no signed-out pages linger in the client router.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- intentional hard reload
    if (state.ok) window.location.assign("/admin");
  }, [state.ok]);

  return (
    <form action={action} className="space-y-5" noValidate>
      {signUp && (
        <label className="block">
          <span className="label mb-2 block text-ink-soft">Setup code</span>
          <input name="setupCode" autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} className="input font-mono tracking-wider" />
          <span className="mt-1.5 block text-xs text-muted">The one-time code you were given with the website</span>
        </label>
      )}
      {signUp && (
        <label className="block">
          <span className="label mb-2 block text-ink-soft">Your name</span>
          <input name="name" autoComplete="name" defaultValue={state.name} className="input" />
        </label>
      )}
      <label className="block">
        <span className="label mb-2 block text-ink-soft">Email</span>
        <input name="email" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} defaultValue={state.email} className="input" />
      </label>
      <label className="block">
        <span className="label mb-2 block text-ink-soft">Password</span>
        <PasswordInput name="password" autoComplete={signUp ? "new-password" : "current-password"} />
        {signUp && <span className="mt-1.5 block text-xs text-muted">At least 10 characters</span>}
      </label>
      {!signUp && (
        <p className="-mt-2 text-right text-sm">
          <Link href="/admin/forgot-password" className="underline underline-offset-4">Forgot password?</Link>
        </p>
      )}
      {signUp && (
        <label className="block">
          <span className="label mb-2 block text-ink-soft">Confirm password</span>
          <PasswordInput name="confirmPassword" autoComplete="new-password" />
        </label>
      )}
      {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <button type="submit" className="btn-primary w-full" disabled={pending || state.ok}>
        {pending || state.ok ? "Please wait…" : signUp ? "Create admin account" : "Sign in"}
      </button>
    </form>
  );
}
