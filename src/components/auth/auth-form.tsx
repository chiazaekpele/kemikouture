"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { PasswordInput } from "@/components/ui/password-input";
import { signInAction, signUpAction, type AuthState } from "@/lib/auth/actions";
import { NIGERIA_LGAS, NIGERIAN_STATES } from "@/lib/nigeria";
import { safeRedirect } from "./safe-redirect";

type Mode = "sign-in" | "sign-up";

export function AuthForm({ mode }: { mode: Mode }) {
  const params = useSearchParams();
  const redirectTo = safeRedirect(params.get("redirectTo"));
  const [state, action, pending] = useActionState<AuthState, FormData>(
    mode === "sign-up" ? signUpAction : signInAction,
    {},
  );

  useEffect(() => {
    // Full navigation: the client router may hold prefetches made while signed
    // out (e.g. /account → redirect to sign-in), which would send us back here.
    if (state.ok) window.location.assign(redirectTo);
  }, [state.ok, redirectTo]);

  const errors = state.fieldErrors ?? {};
  const v = state.values ?? {};
  const other = mode === "sign-in" ? "sign-up" : "sign-in";
  const otherHref = `/auth/${other}?redirectTo=${encodeURIComponent(redirectTo)}`;

  return (
    <div>
      <form action={action} className="grid gap-5 f-sm:grid-cols-2" noValidate>
        {mode === "sign-up" ? (
          <>
            <Field label="Full name" name="fullName" autoComplete="name" defaultValue={v.fullName} error={errors.fullName} className="f-sm:col-span-2" />
            <Field label="Email address" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} defaultValue={v.email} error={errors.email} />
            <Field label="Phone number" name="phone" type="tel" autoComplete="tel" defaultValue={v.phone} placeholder="0813 956 3816" error={errors.phone} />
            <StateLgaFields defaultState={v.state} defaultLga={v.lga} errors={errors} />
            <Field
              label="Delivery address"
              name="address"
              autoComplete="street-address"
              defaultValue={v.address}
              hint="House number, street and a landmark. You can change it at checkout."
              error={errors.address}
              className="f-sm:col-span-2"
            />
            <Field
              label="Password"
              name="password"
              type="password"
              autoComplete="new-password"
              hint="At least 8 characters"
              error={errors.password}
              className="f-sm:col-span-2"
            />
          </>
        ) : (
          <>
            <Field label="Email address" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} defaultValue={v.email} error={errors.email} className="f-sm:col-span-2" />
            <Field
              label="Password"
              name="password"
              type="password"
              autoComplete="current-password"
              error={errors.password}
              className="f-sm:col-span-2"
            />
            <p className="-mt-2 text-right text-sm f-sm:col-span-2">
              <Link href="/auth/forgot-password" className="underline underline-offset-4">Forgot password?</Link>
            </p>
          </>
        )}

        {state.error && (
          <p role="alert" className="text-sm text-danger f-sm:col-span-2">
            {state.error}
          </p>
        )}
        <button type="submit" className="btn-primary w-full f-sm:col-span-2" disabled={pending || state.ok}>
          {pending || state.ok ? "Please wait…" : mode === "sign-in" ? "Sign in" : "Create account"}
        </button>
      </form>

      <p className="mt-8 text-center text-sm text-muted">
        {mode === "sign-in" ? "New to Kemikouture? " : "Already have an account? "}
        <Link href={otherHref} className="font-semibold text-ink underline underline-offset-4">
          {mode === "sign-in" ? "Create an account" : "Sign in"}
        </Link>
      </p>
    </div>
  );
}

function Field({
  label,
  name,
  hint,
  error,
  className = "",
  ...props
}: { label: string; name: string; hint?: string; error?: string; className?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const describedBy = error ? `${name}-error` : hint ? `${name}-hint` : undefined;
  return (
    <label className={`block ${className}`}>
      <span className="label mb-2 block text-ink-soft">{label}</span>
      {props.type === "password" ? (
        <PasswordInput name={name} aria-invalid={Boolean(error) || undefined} aria-describedby={describedBy} {...props} />
      ) : (
        <input name={name} className="input" aria-invalid={Boolean(error) || undefined} aria-describedby={describedBy} {...props} />
      )}
      {error ? (
        <span id={`${name}-error`} className="mt-1.5 block text-sm text-danger">{error}</span>
      ) : (
        hint && <span id={`${name}-hint`} className="mt-1.5 block text-xs text-muted">{hint}</span>
      )}
    </label>
  );
}

type StateName = (typeof NIGERIAN_STATES)[number];

/** State and LGA selects; the LGA list follows the chosen state. */
export function StateLgaFields({
  defaultState,
  defaultLga,
  errors,
}: {
  defaultState?: string;
  defaultLga?: string;
  errors: Record<string, string>;
}) {
  const [state, setState] = useState<StateName | "">(
    (NIGERIAN_STATES as readonly string[]).includes(defaultState ?? "") ? (defaultState as StateName) : "",
  );
  const lgas = state ? NIGERIA_LGAS[state] : [];
  return (
    <>
      <label className="block">
        <span className="label mb-2 block text-ink-soft">State</span>
        <select
          name="state"
          value={state}
          onChange={(e) => setState(e.target.value as StateName)}
          autoComplete="address-level1"
          aria-invalid={Boolean(errors.state) || undefined}
          aria-describedby={errors.state ? "state-error" : undefined}
          className="input"
        >
          <option value="" disabled>Choose a state</option>
          {NIGERIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        {errors.state && <span id="state-error" className="mt-1.5 block text-sm text-danger">{errors.state}</span>}
      </label>
      <label className="block">
        <span className="label mb-2 block text-ink-soft">Local government area</span>
        <select
          key={state}
          name="lga"
          defaultValue={lgas.includes(defaultLga ?? "") ? defaultLga : ""}
          disabled={!state}
          aria-invalid={Boolean(errors.lga) || undefined}
          aria-describedby={errors.lga ? "lga-error" : undefined}
          className="input"
        >
          <option value="" disabled>{state ? "Choose an LGA" : "Choose a state first"}</option>
          {lgas.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
        {errors.lga && <span id="lga-error" className="mt-1.5 block text-sm text-danger">{errors.lga}</span>}
      </label>
    </>
  );
}
