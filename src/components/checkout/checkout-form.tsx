"use client";

import { useActionState, useState } from "react";
import { placeOrder, type CheckoutState } from "@/lib/orders/checkout-actions";
import { formatNaira } from "@/lib/money";
import { zoneCovers } from "@/lib/delivery";
import { LAGOS_LGAS, NIGERIA_LGAS, NIGERIAN_STATES } from "@/lib/nigeria";

type Address = {
  id: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  lga: string | null;
  landmark: string | null;
};
type Zone = { id: string; name: string; fee: number; etaText: string; states: string[]; lgas: string[]; isPickup: boolean };

export function CheckoutForm({
  addresses,
  zones,
  subtotal,
  defaultName,
  defaultPhone,
  defaultCity,
  defaultState,
  defaultLga,
}: {
  addresses: Address[];
  zones: Zone[];
  subtotal: number;
  defaultName: string;
  defaultPhone: string;
  /** From the customer's sign-up profile, until they save an address. */
  defaultCity: string;
  defaultState: string;
  defaultLga: string;
}) {
  const [state, action, pending] = useActionState<CheckoutState, FormData>(placeOrder, {});
  const [addressId, setAddressId] = useState(addresses[0]?.id ?? "");
  const selected = addresses.find((a) => a.id === addressId);
  const [stateName, setStateName] = useState(selected?.state ?? defaultState);
  const currentState = selected?.state ?? stateName;
  const [lgaName, setLgaName] = useState(defaultLga);
  const currentLga = selected?.lga || lgaName;
  const askLga = Boolean(currentState);
  const available = zones.filter((z) => zoneCovers(z, currentState, currentLga));
  const [zoneId, setZoneId] = useState("");
  const zone = available.find((z) => z.id === zoneId) ?? (available.length === 1 ? available[0] : undefined);
  const err = state.fieldErrors ?? {};

  return (
    <form action={action} className="grid gap-12 f-lg:grid-cols-[1fr_360px]" noValidate>
      <div className="space-y-10">
        <fieldset>
          <legend className="title-card">Delivery address</legend>
          {addresses.length > 0 && (
            <div className="mt-6 space-y-3">
              {addresses.map((a) => (
                <label key={a.id} className={`flex cursor-pointer gap-3 rounded-none border p-4 text-sm ${addressId === a.id ? "border-ink" : "border-rule"}`}>
                  <input type="radio" name="addressChoice" checked={addressId === a.id} onChange={() => setAddressId(a.id)} className="mt-1 accent-ink" />
                  <span>
                    <span className="font-medium">{a.fullName}</span> · {a.phone}
                    <br />
                    {[a.line1, a.line2, a.city, a.state].filter(Boolean).join(", ")}
                  </span>
                </label>
              ))}
              <label className={`flex cursor-pointer gap-3 rounded-none border p-4 text-sm ${addressId === "" ? "border-ink" : "border-rule"}`}>
                <input type="radio" name="addressChoice" checked={addressId === ""} onChange={() => setAddressId("")} className="accent-ink" />
                Use a new address
              </label>
            </div>
          )}

          {selected ? (
            <>
              <input type="hidden" name="addressId" value={selected.id} />
              {(["fullName", "phone", "line1", "line2", "city", "state", "landmark"] as const).map((k) => (
                <input key={k} type="hidden" name={k} value={selected[k] ?? ""} />
              ))}
              {selected.lga ? (
                <input type="hidden" name="lga" value={selected.lga} />
              ) : (
                askLga && (
                  <div className="mt-5 f-sm:max-w-sm">
                    <LgaSelect state={currentState} value={lgaName} onChange={(v) => { setLgaName(v); setZoneId(""); }} error={err.lga} />
                  </div>
                )
              )}
            </>
          ) : (
            <div className="mt-6 grid gap-5 f-sm:grid-cols-2">
              <Field label="Full name" name="fullName" autoComplete="name" defaultValue={defaultName} error={err.fullName} />
              <Field label="Phone" name="phone" type="tel" autoComplete="tel" defaultValue={defaultPhone} error={err.phone} />
              <Field label="Street address" name="line1" autoComplete="address-line1" error={err.line1} className="f-sm:col-span-2" />
              <Field label="Apartment, suite (optional)" name="line2" autoComplete="address-line2" className="f-sm:col-span-2" />
              <Field label="City / town" name="city" autoComplete="address-level2" defaultValue={defaultCity} error={err.city} />
              <label className="block">
                <span className="label mb-2 block text-ink-soft">State</span>
                <select name="state" value={stateName} onChange={(e) => { setStateName(e.target.value); setLgaName(""); setZoneId(""); }} className="input" aria-invalid={!!err.state}>
                  <option value="">Choose a state</option>
                  {NIGERIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                {err.state && <span className="mt-1 block text-xs text-danger">{err.state}</span>}
              </label>
              {askLga && (
                <div className="f-sm:col-span-2">
                  <LgaSelect state={currentState} value={lgaName} onChange={(v) => { setLgaName(v); setZoneId(""); }} error={err.lga} />
                </div>
              )}
              <Field label="Nearest landmark (optional)" name="landmark" className="f-sm:col-span-2" />
              <label className="flex items-center gap-3 text-sm f-sm:col-span-2">
                <input type="checkbox" name="saveAddress" defaultChecked className="size-4 accent-ink" />
                Save this address to my account
              </label>
            </div>
          )}
        </fieldset>

        <fieldset>
          <legend className="title-card">Delivery</legend>
          {!currentState ? (
            <p className="mt-4 text-sm text-muted">Choose your state to see delivery options.</p>
          ) : askLga && !currentLga ? (
            <p className="mt-4 text-sm text-muted">Choose your local government area to see delivery options.</p>
          ) : available.length === 0 ? (
            <p className="mt-4 text-sm text-danger">
              We don’t deliver to {askLga ? `${currentLga}, ` : ""}{currentState} yet. <a href="/contact" className="underline">Contact us</a> and we’ll see what we can do.
            </p>
          ) : (
            <div className="mt-6 space-y-3">
              {available.map((z) => (
                <label key={z.id} className={`flex cursor-pointer items-center justify-between gap-3 rounded-none border p-4 text-sm ${zone?.id === z.id ? "border-ink" : "border-rule"}`}>
                  <span className="flex gap-3">
                    <input type="radio" name="deliveryZoneId" value={z.id} checked={zone?.id === z.id} onChange={() => setZoneId(z.id)} className="mt-1 accent-ink" />
                    <span>
                      <span className="font-medium">{z.name}</span>
                      <br />
                      <span className="text-muted">{z.etaText}</span>
                    </span>
                  </span>
                  <span>{z.fee === 0 ? "Free" : formatNaira(z.fee)}</span>
                </label>
              ))}
            </div>
          )}
          {err.deliveryZoneId && <p className="mt-2 text-xs text-danger">{err.deliveryZoneId}</p>}
        </fieldset>
      </div>

      <aside className="h-fit bg-wash p-6 f-lg:sticky f-lg:top-28 rounded-none">
        <h2 className="label text-ink-soft">Order total</h2>
        <dl className="mt-6 space-y-3 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatNaira(subtotal)}</dd></div>
          <div className="flex justify-between"><dt>Delivery</dt><dd>{zone ? formatNaira(zone.fee) : "-"}</dd></div>
          <div className="flex justify-between border-t border-rule pt-3 text-base font-semibold">
            <dt>Total</dt><dd>{formatNaira(subtotal + (zone?.fee ?? 0))}</dd>
          </div>
        </dl>
        {state.error && <p role="alert" className="mt-6 text-sm text-danger">{state.error}</p>}
        <button type="submit" className="btn-primary mt-8 w-full" disabled={pending || !zone}>
          {pending ? "Placing order…" : "Place order"}
        </button>
        <p className="mt-4 text-xs leading-relaxed text-muted">
          Next you’ll see our bank details. Pay by transfer, then send us your receipt. Your items are held for 60 minutes while you pay.
        </p>
      </aside>
    </form>
  );
}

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

/** The state's local government areas; Lagos ones show familiar neighbourhoods to help customers find theirs. */
function LgaSelect({ state, value, onChange, error }: { state: string; value: string; onChange: (v: string) => void; error?: string }) {
  const lgas = (NIGERIA_LGAS as Record<string, readonly string[]>)[state] ?? [];
  const hint = (name: string) => LAGOS_LGAS.find((l) => l.name === name)?.areas;
  return (
    <label className="block">
      <span className="label mb-2 block text-ink-soft">Local government area</span>
      <select name="lga" value={value} onChange={(e) => onChange(e.target.value)} className="input" aria-invalid={!!error}>
        <option value="">Choose your area</option>
        {lgas.map((l) => (
          <option key={l} value={l}>{state === "Lagos" && hint(l) ? `${l} (${hint(l)})` : l}</option>
        ))}
      </select>
      {error && <span className="mt-1 block text-xs text-danger">{error}</span>}
    </label>
  );
}
