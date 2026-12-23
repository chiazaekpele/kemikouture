"use client";

import { useActionState, useState, useTransition } from "react";
import {
  archiveCategory,
  saveCategory,
  saveZone,
  type ActionState,
} from "@/lib/admin/catalogue-actions";
import { adjustStock } from "@/lib/admin/product-actions";
import { NIGERIAN_STATES } from "@/lib/nigeria";
import { PhotoField } from "./photo-field";
import { Field } from "./ui";

function Result({ state }: { state: ActionState }) {
  if (state.error) return <p role="alert" className="text-sm text-danger">{state.error}</p>;
  if (state.ok) return <p role="status" className="text-sm text-success">Saved.</p>;
  return null;
}

function Toggle({ title, children, defaultOpen = false }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="group">
      <summary className="cursor-pointer text-sm underline underline-offset-4">{title}</summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}

// ─── Categories ─────────────────────────────────────────────────────────────

type Category = { id: string; name: string; slug: string; description: string | null; imageUrl: string | null; sortOrder: number; isVisible: boolean };

export function CategoryForm({ category }: { category?: Category }) {
  const [state, action, pending] = useActionState(saveCategory, {});
  return (
    <form action={action} className="grid gap-4 f-sm:grid-cols-2">
      {category && <input type="hidden" name="id" value={category.id} />}
      <Field label="Name" name="name" defaultValue={category?.name} />
      <Field label="Web address" name="slug" defaultValue={category?.slug} hint="Leave blank and it’s made from the name" />
      <Field label="Description" name="description" defaultValue={category?.description ?? ""} className="f-sm:col-span-2" />
      <PhotoField name="imageUrl" label="Category photo" kind="categories" initial={category?.imageUrl} hint="Portrait (3:4) works best. Shown on the home page." className="f-sm:col-span-2" />
      <Field label="Position" name="sortOrder" inputMode="numeric" defaultValue={String(category?.sortOrder ?? 0)} hint="Lower numbers show first in the menu" />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isVisible" defaultChecked={category?.isVisible ?? true} className="size-4 accent-ink" /> Visible in the shop
      </label>
      <div className="flex items-center gap-3 f-sm:col-span-2">
        <button className="btn-primary px-4 py-2" disabled={pending}>{category ? "Save" : "Add category"}</button>
        <Result state={state} />
      </div>
    </form>
  );
}

export function CategoryRow({ category, productCount }: { category: Category; productCount: number }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionState>({});
  return (
    <li className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p>
          <span className="font-semibold">{category.name}</span>
          <span className="text-sm text-muted"> · /shop/{category.slug} · {productCount} products{category.isVisible ? "" : " · hidden"}</span>
        </p>
        <button type="button" className="text-xs text-muted underline" disabled={pending} onClick={() => start(async () => setResult(await archiveCategory(category.id)))}>
          Archive
        </button>
      </div>
      <Toggle title="Edit"><CategoryForm category={category} /></Toggle>
      <Result state={result} />
    </li>
  );
}

// ─── Delivery zones ─────────────────────────────────────────────────────────

type Zone = { id: string; name: string; fee: number; etaText: string; states: string[]; isPickup: boolean; isActive: boolean; sortOrder: number };

export function ZoneForm({ zone }: { zone?: Zone }) {
  const [state, action, pending] = useActionState(saveZone, {});
  const [states, setStates] = useState<Set<string>>(new Set(zone?.states ?? []));
  const toggleAll = (on: boolean) => setStates(new Set(on ? NIGERIAN_STATES : []));
  return (
    <form action={action} className="grid gap-4 f-sm:grid-cols-2">
      {zone && <input type="hidden" name="id" value={zone.id} />}
      <Field label="Name shown at checkout" name="name" defaultValue={zone?.name} placeholder="Lagos mainland" />
      <Field label="Fee (₦)" name="fee" inputMode="decimal" defaultValue={zone ? String(zone.fee / 100) : ""} />
      <Field label="Delivery time" name="etaText" defaultValue={zone?.etaText} placeholder="1–2 working days" />
      <Field label="Position" name="sortOrder" inputMode="numeric" defaultValue={String(zone?.sortOrder ?? 0)} hint="Lower numbers show first at checkout" />
      <fieldset className="f-sm:col-span-2">
        <legend className="mb-2 flex items-center gap-4 text-[0.8125rem] font-medium tracking-wide text-ink-soft">
          States
          <button type="button" className="normal-case tracking-normal underline" onClick={() => toggleAll(true)}>All</button>
          <button type="button" className="normal-case tracking-normal underline" onClick={() => toggleAll(false)}>None</button>
        </legend>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm f-sm:grid-cols-4">
          {NIGERIAN_STATES.map((s) => (
            <label key={s} className="flex items-center gap-2">
              <input
                type="checkbox"
                name="states"
                value={s}
                checked={states.has(s)}
                onChange={(e) => setStates((prev) => { const n = new Set(prev); if (e.target.checked) n.add(s); else n.delete(s); return n; })}
                className="size-4 accent-ink"
              />
              {s}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isPickup" defaultChecked={zone?.isPickup} className="size-4 accent-ink" /> Pickup (offered for every state)
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isActive" defaultChecked={zone?.isActive ?? true} className="size-4 accent-ink" /> Offered at checkout
      </label>
      <div className="flex items-center gap-3 f-sm:col-span-2">
        <button className="btn-primary px-4 py-2" disabled={pending}>{zone ? "Save" : "Add delivery option"}</button>
        <Result state={state} />
      </div>
    </form>
  );
}

// ─── Inventory ──────────────────────────────────────────────────────────────

export function QuickAdjust({ variantId }: { variantId: string }) {
  const [state, action, pending] = useActionState(adjustStock, {});
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="variantId" value={variantId} />
      <label className="sr-only" htmlFor={`d-${variantId}`}>Stock change</label>
      <input id={`d-${variantId}`} name="delta" inputMode="numeric" placeholder="+/-" className="input w-20 px-2 py-1.5 text-sm" />
      <select name="reason" defaultValue="RESTOCK" aria-label="Reason" className="input w-auto px-2 py-1.5 text-sm">
        <option value="RESTOCK">Restock</option>
        <option value="CORRECTION">Correction</option>
        <option value="RETURN">Return</option>
        <option value="DAMAGE">Damage</option>
      </select>
      <button className="btn-secondary px-3 py-1.5 text-xs" disabled={pending}>Apply</button>
      <Result state={state} />
    </form>
  );
}
