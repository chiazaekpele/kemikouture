"use client";

import { useActionState, useRef } from "react";
import { saveAreaZones } from "@/lib/admin/catalogue-actions";

type Row = { name: string; hint?: string; fee: number | null; eta: string };

/**
 * One price per area (Lagos LGA or state), saved together. An empty price
 * means Kemikouture doesn't deliver there; "Set all" fills every price at once.
 */
export function AreaPrices({ kind, rows, etaPlaceholder }: { kind: "lga" | "state"; rows: Row[]; etaPlaceholder: string }) {
  const [state, action, pending] = useActionState(saveAreaZones, {});
  const form = useRef<HTMLFormElement>(null);
  const all = useRef<HTMLInputElement>(null);

  const setAll = () => {
    const value = all.current?.value ?? "";
    form.current?.querySelectorAll<HTMLInputElement>("input[data-fee]").forEach((i) => (i.value = value));
  };

  return (
    <form ref={form} action={action} className="space-y-4">
      <input type="hidden" name="kind" value={kind} />
      <div className="flex flex-wrap items-end gap-3 rounded-none bg-wash/50 p-3">
        <label className="block">
          <span className="label mb-2 block text-ink-soft">Set every price to (₦)</span>
          <input ref={all} inputMode="decimal" className="input w-36 py-2" placeholder="4000" />
        </label>
        <button type="button" onClick={setAll} className="btn-secondary px-4 py-2">Fill all</button>
        <p className="pb-2 text-xs text-muted">Then change any that differ, and save.</p>
      </div>

      <ul className="divide-y divide-rule overflow-hidden rounded-none border border-rule">
        {rows.map((r) => (
          <li key={r.name} className="grid items-center gap-2 px-4 py-3 f-sm:grid-cols-[1fr_9rem_12rem] f-sm:gap-4">
            <div>
              <p className="font-semibold">{r.name}</p>
              {r.hint && <p className="text-xs text-muted">{r.hint}</p>}
            </div>
            <label className="flex items-center gap-2">
              <span className="text-sm text-muted f-sm:sr-only">Price</span>
              <span aria-hidden className="text-muted">₦</span>
              <input
                data-fee
                name={`fee:${r.name}`}
                inputMode="decimal"
                defaultValue={r.fee === null ? "" : String(r.fee / 100)}
                placeholder="Not offered"
                aria-label={`Delivery price, ${r.name}`}
                className="input py-2"
              />
            </label>
            <label className="flex items-center gap-2">
              <span className="text-sm text-muted f-sm:sr-only">Delivery time</span>
              <input name={`eta:${r.name}`} defaultValue={r.eta} placeholder={etaPlaceholder} aria-label={`Delivery time, ${r.name}`} className="input py-2 text-sm" />
            </label>
          </li>
        ))}
      </ul>

      <div className="flex items-center gap-4">
        <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Save prices"}</button>
        {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
        {state.ok && !pending && <p role="status" className="text-sm text-success">Saved.</p>}
      </div>
    </form>
  );
}
