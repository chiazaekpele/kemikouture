"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { PasswordInput } from "@/components/ui/password-input";
import { requestResetCode, resetPasswordWithCode, type ResetState } from "@/lib/auth/reset-actions";

/**
 * Forgot password, in two steps on one page: the email address, then the
 * 6-digit code from the email with a new password. Shared by the shop and the
 * admin; `signInHref` is where the person signs in afterwards.
 */
export function ResetPasswordForm({ signInHref, minLength = 8 }: { signInHref: string; minLength?: number }) {
  const [requested, request, requesting] = useActionState<ResetState, FormData>(requestResetCode, {});
  const [reset, submitReset, resetting] = useActionState<ResetState, FormData>(resetPasswordWithCode, {});
  const [startOver, setStartOver] = useState(0);

  if (reset.step === "done") {
    return (
      <div role="status" className="space-y-5">
        <p>Your password has been changed. You can sign in with it now.</p>
        <Link href={signInHref} className="btn-primary w-full">Sign in</Link>
      </div>
    );
  }

  const email = requested.email ?? reset.email ?? "";
  const onCodeStep = (requested.step === "code" || reset.step === "code") && startOver === 0;

  if (!onCodeStep) {
    return (
      <form action={(fd) => { setStartOver(0); request(fd); }} className="space-y-5" noValidate>
        <p className="text-sm text-muted">Enter the email you signed up with and we’ll send you a 6-digit code to set a new password.</p>
        <label className="block">
          <span className="label mb-2 block text-ink-soft">Email address</span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            defaultValue={email}
            aria-invalid={Boolean(requested.fieldErrors?.email) || undefined}
            className="input"
          />
          {requested.fieldErrors?.email && <span className="mt-1.5 block text-sm text-danger">{requested.fieldErrors.email}</span>}
        </label>
        {requested.error && <p role="alert" className="text-sm text-danger">{requested.error}</p>}
        <button type="submit" className="btn-primary w-full" disabled={requesting}>
          {requesting ? "Sending…" : "Send code"}
        </button>
        <p className="text-center text-sm">
          <Link href={signInHref} className="underline underline-offset-4">Back to sign in</Link>
        </p>
      </form>
    );
  }

  const errors = reset.fieldErrors ?? {};
  return (
    <div className="space-y-6">
      <p role="status" className="text-sm text-muted">
        If an account uses <strong className="break-all text-ink">{email}</strong>, we’ve emailed it a 6-digit code. It can take a minute to
        arrive; check your spam folder too.
      </p>
      <form action={submitReset} className="space-y-5" noValidate>
        <input type="hidden" name="email" value={email} />
        <label className="block">
          <span className="label mb-2 block text-ink-soft">Code from the email</span>
          <input
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            aria-invalid={Boolean(errors.code) || undefined}
            className="input font-mono text-lg tracking-[0.4em]"
          />
          {errors.code && <span className="mt-1.5 block text-sm text-danger">{errors.code}</span>}
        </label>
        <label className="block">
          <span className="label mb-2 block text-ink-soft">New password</span>
          <PasswordInput name="password" autoComplete="new-password" aria-invalid={Boolean(errors.password) || undefined} />
          {errors.password ? (
            <span className="mt-1.5 block text-sm text-danger">{errors.password}</span>
          ) : (
            <span className="mt-1.5 block text-xs text-muted">At least {minLength} characters</span>
          )}
        </label>
        <label className="block">
          <span className="label mb-2 block text-ink-soft">Confirm new password</span>
          <PasswordInput name="confirmPassword" autoComplete="new-password" aria-invalid={Boolean(errors.confirmPassword) || undefined} />
          {errors.confirmPassword && <span className="mt-1.5 block text-sm text-danger">{errors.confirmPassword}</span>}
        </label>
        {reset.error && <p role="alert" className="text-sm text-danger">{reset.error}</p>}
        <button type="submit" className="btn-primary w-full" disabled={resetting}>
          {resetting ? "Please wait…" : "Set new password"}
        </button>
      </form>
      <div className="flex flex-wrap justify-between gap-3 text-sm">
        <form action={request}>
          <input type="hidden" name="email" value={email} />
          <button type="submit" className="underline underline-offset-4" disabled={requesting}>
            {requesting ? "Sending…" : "Send a new code"}
          </button>
        </form>
        <button type="button" className="underline underline-offset-4" onClick={() => setStartOver((n) => n + 1)}>
          Use a different email
        </button>
      </div>
    </div>
  );
}
