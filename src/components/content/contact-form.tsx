"use client";

import { useActionState } from "react";
import { sendContactMessage, type ContactState } from "@/lib/content/contact-action";

function Field({ label, name, error, ...props }: { label: string; name: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="label mb-2 block text-ink-soft">{label}</span>
      <input name={name} className="input" aria-invalid={!!error} {...props} />
      {error && <span className="mt-1 block text-xs text-danger">{error}</span>}
    </label>
  );
}

export function ContactForm() {
  const [state, action, pending] = useActionState<ContactState, FormData>(sendContactMessage, {});
  if (state.ok) {
    return (
      <div role="status" className="bg-wash p-8 rounded-none">
        <p className="title-card">Thank you, we’ve got your message.</p>
        <p className="mt-2 text-muted">We’ll reply by email as soon as we can.</p>
      </div>
    );
  }
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="relative grid gap-5 sm:grid-cols-2" noValidate>
      <Field label="Name" name="name" autoComplete="name" error={err.name} />
      <Field label="Email" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} error={err.email} />
      <Field label="Phone (optional)" name="phone" type="tel" autoComplete="tel" />
      <Field label="Order number (optional)" name="orderRef" placeholder="MR26-…" />
      <div className="sm:col-span-2"><Field label="Subject (optional)" name="subject" /></div>
      <label className="block sm:col-span-2">
        <span className="label mb-2 block text-ink-soft">Message</span>
        <textarea name="message" rows={6} className="input" aria-invalid={!!err.message} />
        {err.message && <span className="mt-1 block text-xs text-danger">{err.message}</span>}
      </label>
      {/* Honeypot for bots: hidden from people and assistive tech. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Website <input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      {state.error && <p role="alert" className="text-sm text-danger sm:col-span-2">{state.error}</p>}
      <div className="sm:col-span-2">
        <button className="btn-primary" disabled={pending}>{pending ? "Sending…" : "Send message"}</button>
      </div>
    </form>
  );
}
