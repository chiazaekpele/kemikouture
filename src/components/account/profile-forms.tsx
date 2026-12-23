"use client";

import { useActionState, useState, useTransition } from "react";
import {
  deleteAccount,
  deleteAddress,
  saveAddress,
  setDefaultAddress,
  updateProfile,
  type FormState,
} from "@/lib/account/actions";
import { StateLgaFields } from "@/components/auth/auth-form";
import { NIGERIA_LGAS, NIGERIAN_STATES } from "@/lib/nigeria";

type Address = {
  id: string;
  label: string | null;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  lga: string | null;
  landmark: string | null;
  isDefault: boolean;
};

function Field({
  label,
  name,
  error,
  className = "",
  ...props
}: { label: string; name: string; error?: string; className?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={`block ${className}`}>
      <span className="label mb-2 block text-ink-soft">{label}</span>
      <input name={name} className="input" aria-invalid={!!error} {...props} />
      {error && <span className="mt-1 block text-xs text-danger">{error}</span>}
    </label>
  );
}

function Status({ state }: { state: FormState }) {
  if (state.error) return <p role="alert" className="text-sm text-danger">{state.error}</p>;
  if (state.ok) return <p role="status" className="text-sm text-success">Saved.</p>;
  return null;
}

export function ProfileForm({
  name,
  email,
  phone,
  state: stateName,
  lga,
  marketingConsent,
}: {
  name: string;
  email: string;
  phone: string;
  state: string;
  lga: string;
  marketingConsent: boolean;
}) {
  const [state, action, pending] = useActionState(updateProfile, {});
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid max-w-xl gap-5" noValidate>
      <Field label="Full name" name="name" defaultValue={name} autoComplete="name" error={err.name} />
      <label className="block">
        <span className="label mb-2 block text-ink-soft">Email</span>
        <input value={email} readOnly className="input bg-wash text-muted" aria-describedby="email-note" />
        <span id="email-note" className="mt-1 block text-xs text-muted">Contact us to change your email address.</span>
      </label>
      <Field label="Phone" name="phone" type="tel" defaultValue={phone} autoComplete="tel" error={err.phone} />
      <div className="grid gap-5 f-sm:grid-cols-2">
        <StateLgaFields defaultState={stateName} defaultLga={lga} errors={err as Record<string, string>} />
      </div>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="marketingConsent" defaultChecked={marketingConsent} className="mt-0.5 size-4 accent-ink" />
        Email me about new arrivals and offers. You can change this at any time.
      </label>
      <div className="flex items-center gap-4">
        <button type="submit" className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Save profile"}</button>
        <Status state={state} />
      </div>
    </form>
  );
}

function AddressForm({ address, onDone }: { address?: Address; onDone: () => void }) {
  const [state, action, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    const r = await saveAddress(prev, fd);
    if (r.ok) onDone();
    return r;
  }, {});
  const err = state.fieldErrors ?? {};
  const [stateName, setStateName] = useState(address?.state ?? "");
  return (
    <form action={action} className="grid gap-5 border border-rule bg-white p-5 f-sm:grid-cols-2 rounded-none" noValidate>
      {address && <input type="hidden" name="id" value={address.id} />}
      <Field label="Label (optional)" name="label" placeholder="Home, Office…" defaultValue={address?.label ?? ""} className="f-sm:col-span-2" />
      <Field label="Recipient name" name="fullName" defaultValue={address?.fullName} autoComplete="name" error={err.fullName} />
      <Field label="Phone" name="phone" type="tel" defaultValue={address?.phone} autoComplete="tel" error={err.phone} />
      <Field label="Street address" name="line1" defaultValue={address?.line1} autoComplete="address-line1" error={err.line1} className="f-sm:col-span-2" />
      <Field label="Apartment, suite (optional)" name="line2" defaultValue={address?.line2 ?? ""} className="f-sm:col-span-2" />
      <Field label="City / town" name="city" defaultValue={address?.city} error={err.city} />
      <label className="block">
        <span className="label mb-2 block text-ink-soft">State</span>
        <select name="state" value={stateName} onChange={(e) => setStateName(e.target.value)} className="input" aria-invalid={!!err.state}>
          <option value="">Choose a state</option>
          {NIGERIAN_STATES.map((s) => <option key={s}>{s}</option>)}
        </select>
        {err.state && <span className="mt-1 block text-xs text-danger">{err.state}</span>}
      </label>
      {stateName && (
        <label key={stateName} className="block f-sm:col-span-2">
          <span className="label mb-2 block text-ink-soft">Local government area</span>
          <select name="lga" defaultValue={address?.lga ?? ""} className="input" aria-invalid={!!err.lga}>
            <option value="">Choose the area</option>
            {(NIGERIA_LGAS as Record<string, readonly string[]>)[stateName]?.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
          {err.lga && <span className="mt-1 block text-xs text-danger">{err.lga}</span>}
        </label>
      )}
      <Field label="Nearest landmark (optional)" name="landmark" defaultValue={address?.landmark ?? ""} className="f-sm:col-span-2" />
      <label className="flex items-center gap-3 text-sm f-sm:col-span-2">
        <input type="checkbox" name="isDefault" defaultChecked={address?.isDefault} className="size-4 accent-ink" />
        Use as my default address
      </label>
      <div className="flex flex-wrap items-center gap-4 f-sm:col-span-2">
        <button type="submit" className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Save address"}</button>
        <button type="button" onClick={onDone} className="text-sm underline underline-offset-4">Cancel</button>
        <Status state={state} />
      </div>
    </form>
  );
}

export function AddressManager({ addresses }: { addresses: Address[] }) {
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className={`space-y-4 ${pending ? "opacity-60" : ""}`}>
      {addresses.length === 0 && editing !== "new" && <p className="text-muted">No saved addresses yet.</p>}
      <ul className="grid gap-4 f-md:grid-cols-2">
        {addresses.map((a) =>
          editing === a.id ? (
            <li key={a.id} className="f-md:col-span-2"><AddressForm address={a} onDone={() => setEditing(null)} /></li>
          ) : (
            <li key={a.id} className="rounded-none border border-rule p-5 text-sm">
              <div className="flex items-start justify-between gap-3">
                <p className="font-medium">{a.label || a.fullName}</p>
                {a.isDefault && <span className="label text-[10px] text-success">Default</span>}
              </div>
              <p className="mt-2 leading-relaxed text-body/85">
                {a.fullName} · {a.phone}
                <br />
                {[a.line1, a.line2, a.landmark, [a.city, a.lga === a.city ? null : a.lga, a.state].filter(Boolean).join(", ")].filter(Boolean).join(", ")}
              </p>
              <div className="mt-4 flex flex-wrap gap-4">
                <button type="button" onClick={() => setEditing(a.id)} className="underline underline-offset-4">Edit</button>
                {!a.isDefault && (
                  <button type="button" onClick={() => startTransition(() => setDefaultAddress(a.id))} className="underline underline-offset-4">Make default</button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (confirm("Delete this address?")) startTransition(() => deleteAddress(a.id));
                  }}
                  className="text-danger underline underline-offset-4"
                >
                  Delete
                </button>
              </div>
            </li>
          ),
        )}
      </ul>
      {editing === "new" ? (
        <AddressForm onDone={() => setEditing(null)} />
      ) : (
        <button type="button" onClick={() => setEditing("new")} className="btn-secondary">Add an address</button>
      )}
    </div>
  );
}

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState(deleteAccount, {});
  return (
    <form action={action} className="max-w-xl space-y-4">
      <p className="text-sm leading-relaxed text-body/85">
        This removes your profile, addresses, saved items and bag, and signs you out. Past orders are kept for our
        records with your name, email, phone and address removed. This can’t be undone.
      </p>
      <Field label="Type DELETE to confirm" name="confirm" autoComplete="off" error={state.fieldErrors?.confirm} />
      {state.error && !state.fieldErrors && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <button type="submit" className="btn border border-danger text-danger hover:bg-danger hover:text-paper" disabled={pending}>
        {pending ? "Deleting…" : "Delete my account"}
      </button>
    </form>
  );
}
