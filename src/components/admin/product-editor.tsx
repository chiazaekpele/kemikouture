"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import type { ProductStatus } from "@/generated/prisma/enums";
import {
  addImage,
  addOption,
  addChoices,
  addOptionValue,
  adjustStock,
  createProduct,
  makeAllVariantsAvailable,
  deleteImage,
  deleteOptionValue,
  generateVariants,
  setQuantities,
  getUploadSignature,
  moveImage,
  setProductStatus,
  updateImage,
  updateProduct,
  updateVariant,
  type ActionState,
} from "@/lib/admin/product-actions";
import { ProductImage } from "@/components/product/product-image";
import { uploadPhoto, withTimeout } from "@/lib/cloudinary-upload";
import { ColourChoices, SizeChoices } from "./choice-pickers";
import { Field } from "./ui";
import { PHOTO_ACCEPT } from "@/lib/photo-formats";

function Result({ state }: { state: ActionState }) {
  if (state.error) return <p role="alert" className="text-sm text-danger">{state.error}</p>;
  if (state.ok) return <p role="status" className="text-sm text-success">Saved.</p>;
  return null;
}

const kobo = (n: number | null | undefined) => (n == null ? "" : String(n / 100));

// ─── Details ────────────────────────────────────────────────────────────────

type Details = {
  id?: string;
  name: string;
  slug: string;
  description: string;
  fabric: string | null;
  care: string | null;
  basePrice: number;
  compareAtPrice: number | null;
  seoTitle: string | null;
  seoDescription: string | null;
  isFeatured: boolean;
  isOneOff: boolean;
  categoryIds: string[];
  dropId: string | null;
};

export type DropChoice = { id: string; number: number; title: string | null; released: boolean };

const chip =
  "flex cursor-pointer select-none items-center gap-2 rounded-full border border-rule bg-white px-3.5 py-2 text-sm transition-colors hover:border-ink has-checked:border-ink has-checked:bg-ink has-checked:text-on-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink";

/**
 * Name, price and description. On a new product it also takes sizes and
 * colours, so one short form creates it; the technical settings sit folded
 * under "More settings".
 */
export function ProductDetailsForm({
  product,
  categories,
  drops,
}: {
  product?: Details;
  categories: { id: string; name: string }[];
  drops: DropChoice[];
}) {
  const [state, action, pending] = useActionState(product?.id ? updateProduct : createProduct, {});
  const err = state.fieldErrors ?? {};
  const isNew = !product?.id;
  return (
    <form action={action} className="grid gap-5 f-lg:grid-cols-2" noValidate>
      {product?.id && <input type="hidden" name="productId" value={product.id} />}
      <Field label="Name" name="name" defaultValue={product?.name} placeholder="e.g. Wine satin midi dress" error={err.name} required className="f-lg:col-span-2" />
      <Field label="Price (₦)" name="basePrice" inputMode="decimal" defaultValue={kobo(product?.basePrice)} placeholder="15000" error={err.basePrice} required />
      <Field
        label="Original price (₦), optional"
        name="compareAtPrice"
        inputMode="decimal"
        defaultValue={kobo(product?.compareAtPrice)}
        hint="Only for a sale: shown crossed out next to the price"
        error={err.compareAtPrice}
      />

      <label className="block f-lg:col-span-2">
        <span className="label mb-2 block text-ink-soft">Drop</span>
        <select name="dropId" defaultValue={product?.dropId ?? drops.find((d) => !d.released)?.id ?? ""} className="input text-sm">
          <option value="">Not in a drop</option>
          {drops.map((d) => (
            <option key={d.id} value={d.id}>
              Drop {d.number}{d.title ? `: ${d.title}` : ""}{d.released ? " (released)" : ""}
            </option>
          ))}
        </select>
        <span className="mt-1 block text-xs text-muted">Pieces in a drop get a code like 04-12 and go on sale together when you release the drop.</span>
      </label>

      {categories.length > 0 && (
        <fieldset className="f-lg:col-span-2">
          <legend className="mb-2 text-[0.8125rem] font-medium tracking-wide text-ink-soft">Category</legend>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <label key={c.id} className={chip}>
                <input type="checkbox" name="categoryIds" value={c.id} defaultChecked={product?.categoryIds.includes(c.id)} className="sr-only" />
                {c.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {isNew && (
        <>
          <fieldset className="space-y-3 f-lg:col-span-2">
            <legend className="mb-1 text-[0.8125rem] font-medium tracking-wide text-ink-soft">Sizes</legend>
            <p className="text-sm text-muted">Tap every size it comes in. One size? Leave these.</p>
            <SizeChoices />
          </fieldset>
          <fieldset className="space-y-3 f-lg:col-span-2">
            <legend className="mb-1 text-[0.8125rem] font-medium tracking-wide text-ink-soft">Colours</legend>
            <p className="text-sm text-muted">Tap every colour it comes in, or add your own. One colour? Leave these.</p>
            <ColourChoices />
          </fieldset>
        </>
      )}

      <label className="block f-lg:col-span-2">
        <span className="label mb-2 block text-ink-soft">Description</span>
        <textarea name="description" rows={4} defaultValue={product?.description} placeholder="What makes it special, how it fits, how to style it" className="input text-sm" />
      </label>
      <label className="block">
        <span className="label mb-2 block text-ink-soft">Fabric</span>
        <textarea name="fabric" rows={2} defaultValue={product?.fabric ?? ""} placeholder="e.g. Satin, 100% polyester" className="input text-sm" />
      </label>
      <label className="block">
        <span className="label mb-2 block text-ink-soft">Care instructions</span>
        <textarea name="care" rows={2} defaultValue={product?.care ?? ""} placeholder="e.g. Hand wash cold, do not tumble dry" className="input text-sm" />
      </label>
      <label className="flex items-start gap-2 text-sm f-lg:col-span-2">
        <input type="checkbox" name="isOneOff" defaultChecked={product?.isOneOff} className="mt-0.5 size-4 accent-ink" />
        <span>
          One of a kind (thrift piece)
          <span className="block text-xs text-muted">Customers see “One of a kind”, and it never shows as running low.</span>
        </span>
      </label>
      <label className="flex items-center gap-2 text-sm f-lg:col-span-2">
        <input type="checkbox" name="isFeatured" defaultChecked={product?.isFeatured} className="size-4 accent-ink" /> Star piece: the big cover photo of its drop on the home page
      </label>

      <details className="f-lg:col-span-2">
        <summary className="cursor-pointer text-sm text-muted">Search engine &amp; web address</summary>
        <div className="mt-4 grid gap-5 f-lg:grid-cols-2">
          <Field label="Web address" name="slug" defaultValue={product?.slug} hint="Leave blank and it’s made from the name" error={err.slug} />
          <Field label="Google title" name="seoTitle" maxLength={70} defaultValue={product?.seoTitle ?? ""} hint="Leave blank to use the name" />
          <Field label="Google description" name="seoDescription" maxLength={160} defaultValue={product?.seoDescription ?? ""} hint="Leave blank to use the description" className="f-lg:col-span-2" />
        </div>
      </details>

      <div className="flex flex-wrap items-center gap-4 f-lg:col-span-2">
        <button className="btn-primary" disabled={pending}>
          {pending ? "Saving…" : isNew ? "Continue: photos & stock" : "Save changes"}
        </button>
        <Result state={state} />
      </div>
    </form>
  );
}

// ─── Status ─────────────────────────────────────────────────────────────────

/**
 * What's left before the piece can go on sale, and the button that does it.
 * A photo is required; zero stock is allowed (it shows as sold out) but flagged.
 */
export function PublishPanel({
  productId,
  status,
  photos,
  available,
  hiddenSizes,
  totalSizes,
  hasChoices,
}: {
  productId: string;
  status: ProductStatus;
  photos: number;
  available: number;
  hiddenSizes: number;
  totalSizes: number;
  hasChoices: boolean;
}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionState>({});
  const set = (s: ProductStatus) => start(async () => setResult(await setProductStatus(productId, s)));
  const allHidden = totalSizes > 0 && hiddenSizes === totalSizes;
  const items = [
    { done: photos > 0, text: photos > 0 ? `${photos} photo${photos === 1 ? "" : "s"}` : "Add at least one photo (step 1)" },
    {
      done: !allHidden,
      text: allHidden
        ? "Everything is hidden, so customers can’t buy any of it"
        : hiddenSizes > 0
          ? `${totalSizes - hiddenSizes} of ${totalSizes} available to buy (${hiddenSizes} hidden from customers)`
          : totalSizes > 1
            ? `All ${totalSizes} available to buy`
            : "Available to buy",
    },
    { done: available > 0, text: available > 0 ? `${available} in stock` : "Set how many you have (step 3), or it shows as sold out" },
  ];
  const live = status === "ACTIVE";
  return (
    <div className="space-y-4 rounded-none border border-rule bg-white p-5 f-sm:p-6">
      <p className="font-semibold">{live ? "It’s on sale in the shop." : status === "ARCHIVED" ? "Archived: hidden from the shop." : "Draft: customers can’t see it yet."}</p>
      {!hasChoices && (
        // Not a blocker (one-size, one-colour pieces exist), but easy to miss when a piece comes in several.
        <p className="rounded-none bg-wash/60 px-4 py-3 text-sm">
          <strong>No sizes or colours:</strong> customers won’t choose any, and it shows as one size. If it comes in more than one size or
          colour, add them in step 2.
        </p>
      )}
      {!live && (
        <ul className="space-y-1.5 text-sm">
          {items.map((i) => (
            <li key={i.text} className="flex items-center gap-2">
              <span aria-hidden className={`grid size-5 shrink-0 place-items-center rounded-full ${i.done ? "bg-ink text-on-ink" : "border border-rule"}`}>
                {i.done && <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"><path d="M3.5 8.5l3 3 6-7" /></svg>}
              </span>
              <span className={i.done ? "" : "text-muted"}>{i.text}</span>
            </li>
          ))}
        </ul>
      )}
      {hiddenSizes > 0 && (
        <button
          type="button"
          className="btn-secondary px-4 py-2"
          disabled={pending}
          onClick={() => start(async () => setResult(await makeAllVariantsAvailable(productId)))}
        >
          Make all available to buy
        </button>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {!live && (
          <button type="button" className="btn-primary" disabled={pending || photos === 0 || allHidden} onClick={() => set("ACTIVE")}>
            {pending ? "Please wait…" : "Put it on sale"}
          </button>
        )}
        {live && <button type="button" className="btn-secondary px-4 py-2" disabled={pending} onClick={() => set("DRAFT")}>Take it off sale</button>}
        {status !== "ARCHIVED" && (
          <button type="button" className="text-sm text-muted underline" disabled={pending} onClick={() => confirm("Archive this product? It disappears from the shop; you can bring it back later.") && set("ARCHIVED")}>
            Archive
          </button>
        )}
      </div>
      <Result state={result} />
    </div>
  );
}

// ─── Options ────────────────────────────────────────────────────────────────

type Option = { id: string; name: string; values: { id: string; value: string; swatchHex: string | null }[] };

const isSize = (o: Option) => /^sizes?$/i.test(o.name.trim());
const isColour = (o: Option) => /^colou?rs?$/i.test(o.name.trim());

export function OptionsEditor({ productId, options }: { productId: string; options: Option[] }) {
  const sizes = options.find(isSize);
  const colours = options.find(isColour);
  const others = options.filter((o) => o !== sizes && o !== colours);
  return (
    <div className="space-y-8">
      <ChoicePanel
        kind="size"
        title="Sizes"
        productId={productId}
        option={sizes}
        empty="Tick every size this piece comes in. One size? Leave this empty."
      />
      <ChoicePanel
        kind="colour"
        title="Colours"
        productId={productId}
        option={colours}
        empty="Tick every colour it comes in, or add your own. Each colour gets its own quantities, and you can link photos to a colour below."
      />
      {others.map((o) => (
        <OptionRow key={o.id} option={o} />
      ))}
      <OtherOption productId={productId} />
    </div>
  );
}

function ChoicePanel({ kind, title, productId, option, empty }: { kind: "size" | "colour"; title: string; productId: string; option?: Option; empty: string }) {
  const [state, action, pending] = useActionState(addChoices, {});
  const [adding, setAdding] = useState(false);
  const [seen, setSeen] = useState(state);
  // Close the "add more" form once a save goes through.
  if (state !== seen) {
    setSeen(state);
    if (state.ok) setAdding(false);
  }
  const values = option?.values.map((v) => v.value) ?? [];
  const showForm = !option || adding;
  return (
    <section className="space-y-3">
      <h3 className="title-card">{title}</h3>
      {option ? <OptionValues option={option} /> : <p className="text-sm text-muted">{empty}</p>}
      {showForm ? (
        <form
          key={values.join("|")}
          action={action}
          className="space-y-3"
        >
          <input type="hidden" name="productId" value={productId} />
          <input type="hidden" name="kind" value={kind} />
          {kind === "size" ? <SizeChoices exclude={values} /> : <ColourChoices exclude={values} />}
          <div className="flex items-center gap-3">
            <button className="btn-secondary px-4 py-2.5" disabled={pending}>
              {pending ? "Saving…" : option ? `Save new ${title.toLowerCase()}` : `Save ${title.toLowerCase()}`}
            </button>
            {option && (
              <button type="button" className="text-sm underline" onClick={() => setAdding(false)}>
                Done
              </button>
            )}
          </div>
        </form>
      ) : (
        <button type="button" className="text-sm font-semibold underline underline-offset-4" onClick={() => setAdding(true)}>
          + Add more {title.toLowerCase()}
        </button>
      )}
      <Result state={state} />
    </section>
  );
}

/** Rarely needed: a choice that isn't a size or colour (e.g. Length, Style). */
function OtherOption({ productId }: { productId: string }) {
  const [state, action, pending] = useActionState(addOption, {});
  return (
    <details className="border-t border-rule pt-4">
      <summary className="cursor-pointer text-sm text-muted">Another kind of choice (for example Length or Style)</summary>
      <form action={action} className="mt-4 grid gap-3 f-sm:grid-cols-[160px_1fr_auto] f-sm:items-end">
        <input type="hidden" name="productId" value={productId} />
        <Field label="Name" name="name" placeholder="Length" />
        <Field label="Choices, separated by commas" name="values" placeholder="Short, Midi, Maxi" />
        <button className="btn-secondary px-4 py-2.5" disabled={pending}>Add</button>
        <div className="f-sm:col-span-3"><Result state={state} /></div>
      </form>
    </details>
  );
}

/** The chosen values as chips, each removable. */
function OptionValues({ option }: { option: Option }) {
  const [removing, start] = useTransition();
  const [removeResult, setRemoveResult] = useState<ActionState>({});
  return (
    <>
      <ul className="flex flex-wrap gap-2">
        {option.values.map((v) => (
          <li key={v.id} className="flex items-center gap-2 rounded-full border border-rule bg-white py-1.5 pl-3 pr-1.5 text-sm">
            {v.swatchHex && <span aria-hidden className="size-4 rounded-full border border-black/15" style={{ background: v.swatchHex }} />}
            {v.value}
            <button
              type="button"
              aria-label={`Remove ${v.value}`}
              className="grid size-7 place-items-center rounded-full text-muted hover:bg-wash hover:text-danger"
              disabled={removing}
              onClick={() => start(async () => setRemoveResult(await deleteOptionValue(v.id)))}
            >
              <svg aria-hidden viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round"><path d="M4 4l8 8M12 4l-8 8" /></svg>
            </button>
          </li>
        ))}
      </ul>
      <Result state={removeResult} />
    </>
  );
}

function OptionRow({ option }: { option: Option }) {
  const [state, action, pending] = useActionState(addOptionValue, {});
  return (
    <section className="space-y-3">
      <h3 className="title-card">{option.name}</h3>
      <OptionValues option={option} />
      <form action={action} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="optionId" value={option.id} />
        <Field label={`Add ${option.name.toLowerCase()}`} name="value" className="w-48" />
        <button className="btn-secondary px-4 py-2.5" disabled={pending}>Add</button>
      </form>
      <Result state={state} />
    </section>
  );
}

// ─── Variants and stock ─────────────────────────────────────────────────────

type Variant = {
  id: string;
  label: string;
  sku: string;
  price: number;
  compareAtPrice: number | null;
  stockOnHand: number;
  stockReserved: number;
  lowStockThreshold: number;
  isActive: boolean;
  valueIds: string[];
};

/** Sizes across, colours down: used when a piece has exactly a size and a colour choice. */
export type StockGrid = {
  sizes: { id: string; value: string }[];
  colours: { id: string; value: string; swatchHex: string | null }[];
};

/**
 * Quantities: one number per size (or one for a single-size piece), saved
 * together. Prices, SKUs, alerts and logged adjustments sit under "More".
 */
export function VariantTable({ productId, variants, hasOptions, grid }: { productId: string; variants: Variant[]; hasOptions: boolean; grid?: StockGrid }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionState>({});
  const [state, action, saving] = useActionState(setQuantities, {});
  const [fillAll, setFillAll] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const fill = () => {
    if (!/^\d+$/.test(fillAll)) return;
    formRef.current?.querySelectorAll<HTMLInputElement>('input[name^="qty:"]').forEach((input) => (input.value = fillAll));
  };
  const total = variants.reduce((n, v) => n + Math.max(0, v.stockOnHand - v.stockReserved), 0);

  if (variants.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted">
          {hasOptions ? "Your sizes will appear here." : "One size? Set how many you have. If it comes in sizes or colours, add them above first."}
        </p>
        <button type="button" className="btn-primary" disabled={pending} onClick={() => start(async () => setResult(await generateVariants(productId)))}>
          {hasOptions ? "Show my sizes" : "Set quantity for this piece"}
        </button>
        <Result state={result} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <form ref={formRef} action={action} className="space-y-4">
        <p className="text-sm text-muted">
          How many of each do you have ready to sell? Customers can’t buy more than this, and it goes down as orders come in.
          {total > 0 && <> Now: <strong className="text-ink">{total} available</strong>.</>}
        </p>
        {variants.length > 1 && (
          <div className="flex flex-wrap items-end gap-2">
            <label className="block">
              <span className="label mb-2 block text-ink-soft">Same number for all</span>
              <input value={fillAll} onChange={(e) => setFillAll(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="e.g. 5" className="input w-28 py-2 text-center" />
            </label>
            <button type="button" className="btn-secondary px-4 py-2.5" onClick={fill} disabled={!fillAll}>Fill all</button>
          </div>
        )}
        {grid ? <StockGridTable grid={grid} variants={variants} /> : <StockList variants={variants} />}
        <div className="flex items-center gap-4">
          <button className="btn-primary" disabled={saving}>{saving ? "Saving…" : "Save quantities"}</button>
          <Result state={state} />
        </div>
      </form>

      <details open className="rounded-none border border-rule bg-white p-4">
        <summary className="cursor-pointer text-sm font-semibold">Each size: own price, SKU, low-stock alert, availability, stock changes</summary>
        <div className="mt-4 space-y-4">
          <p className="text-sm text-muted">
            Each size uses the product price unless you change it here. “Record a change” logs a restock, return or damage with a reason.
          </p>
          <ul className="divide-y divide-rule overflow-hidden rounded-none border border-rule">
            {variants.map((v) => <VariantRow key={v.id} variant={v} />)}
          </ul>
          {hasOptions && (
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className="text-sm underline" disabled={pending} onClick={() => start(async () => setResult(await generateVariants(productId)))}>
                Add any missing size combinations
              </button>
              <Result state={result} />
            </div>
          )}
        </div>
      </details>
    </div>
  );
}

const qtyInput = "input w-16 px-1 py-2 text-center f-sm:w-20";

function StockGridTable({ grid, variants }: { grid: StockGrid; variants: Variant[] }) {
  const cell = (colourId: string, sizeId: string) => variants.find((v) => v.valueIds.includes(colourId) && v.valueIds.includes(sizeId));
  return (
    <div className="overflow-x-auto overscroll-x-contain rounded-none border border-rule bg-white">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-rule">
            <th scope="col" className="sticky left-0 z-10 bg-white p-3 text-left font-medium text-ink-soft">Colour</th>
            {grid.sizes.map((s) => (
              <th key={s.id} scope="col" className="p-3 text-center font-semibold">{s.value}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-rule">
          {grid.colours.map((c) => (
            <tr key={c.id}>
              <th scope="row" className="sticky left-0 z-10 bg-white p-3 text-left font-normal">
                <span className="flex items-center gap-2 whitespace-nowrap">
                  {c.swatchHex && <span aria-hidden className="size-4 shrink-0 rounded-full border border-black/15" style={{ background: c.swatchHex }} />}
                  {c.value}
                </span>
              </th>
              {grid.sizes.map((s) => {
                const v = cell(c.id, s.id);
                return (
                  <td key={s.id} className={`p-2 text-center ${v && !v.isActive ? "bg-wash/40" : ""}`}>
                    {v ? (
                      <>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={v.stockReserved}
                          step={1}
                          name={`qty:${v.id}`}
                          defaultValue={v.stockOnHand}
                          aria-label={`Quantity in stock, ${c.value} size ${s.value}${v.isActive ? "" : " (hidden from customers)"}`}
                          className={qtyInput}
                        />
                        {!v.isActive && <span className="mt-1 block text-[11px] text-muted">hidden</span>}
                      </>
                    ) : (
                      <span className="text-muted">–</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StockList({ variants }: { variants: Variant[] }) {
  return (
    <ul className="divide-y divide-rule overflow-hidden rounded-none border border-rule bg-white">
      {variants.map((v) => {
        const available = v.stockOnHand - v.stockReserved;
        return (
          <li key={v.id} className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${v.isActive ? "" : "bg-wash/40"}`}>
            <div>
              <p className="font-semibold">{v.label || "One size"}</p>
              <p className="text-xs text-muted">
                {!v.isActive ? "Hidden: customers can’t buy this" : available <= 0 ? "Sold out" : available <= v.lowStockThreshold ? `Running low: ${available} left` : `${available} available`}
                {v.stockReserved > 0 && ` · ${v.stockReserved} in unpaid checkouts`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <label className="flex items-center gap-2 text-sm">
              <input type="hidden" name={`avail:${v.id}`} value="1" />
              <input type="checkbox" name={`active:${v.id}`} defaultChecked={v.isActive} className="size-4 accent-ink" />
              Customers can buy
            </label>
            <label className="flex items-center gap-3">
              <span className="text-sm text-muted">How many</span>
              <input
                type="number"
                inputMode="numeric"
                min={v.stockReserved}
                step={1}
                name={`qty:${v.id}`}
                defaultValue={v.stockOnHand}
                aria-label={`Quantity in stock, ${v.label || "one size"}`}
                className="input w-24 py-2 text-center"
              />
            </label>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function VariantRow({ variant: v }: { variant: Variant }) {
  const [state, action, pending] = useActionState(updateVariant, {});
  const [stockState, stockAction, stockPending] = useActionState(adjustStock, {});
  const available = v.stockOnHand - v.stockReserved;
  return (
    <li className={`space-y-4 p-4 ${v.isActive ? "" : "bg-wash/40"}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold">{v.label || "One size"}</p>
        <p className="text-sm">
          <span className={available <= v.lowStockThreshold ? "font-semibold text-pink-ink" : ""}>{available} available</span>
          <span className="text-muted"> · {v.stockOnHand} on hand{v.stockReserved ? ` · ${v.stockReserved} in checkouts` : ""}</span>
        </p>
      </div>
      <form action={action} className="grid gap-3 f-sm:grid-cols-[1.4fr_1fr_1fr_90px_auto_auto] f-sm:items-end">
        <input type="hidden" name="variantId" value={v.id} />
        <Field label="SKU" name="sku" defaultValue={v.sku} />
        <Field label="Price (₦)" name="price" inputMode="decimal" defaultValue={kobo(v.price)} />
        <Field label="Original price (₦)" name="compareAtPrice" inputMode="decimal" defaultValue={kobo(v.compareAtPrice)} />
        <Field label="Low-stock alert at" name="lowStockThreshold" inputMode="numeric" defaultValue={String(v.lowStockThreshold)} />
        <label className="flex items-center gap-2 pb-3 text-sm">
          <input type="checkbox" name="isActive" defaultChecked={v.isActive} className="size-4 accent-ink" /> Customers can buy this
        </label>
        <button className="btn-secondary px-4 py-2.5" disabled={pending}>Save</button>
      </form>
      <Result state={state} />
      <form action={stockAction} className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="variantId" value={v.id} />
        <Field label="Record a change" name="delta" inputMode="numeric" placeholder="+5 or -2" className="w-32" />
        <label className="block">
          <span className="label mb-2 block text-ink-soft">Reason</span>
          <select name="reason" className="input py-2.5 text-sm" defaultValue="RESTOCK">
            <option value="RESTOCK">Restock</option>
            <option value="CORRECTION">Count correction</option>
            <option value="RETURN">Customer return</option>
            <option value="DAMAGE">Damaged / lost</option>
          </select>
        </label>
        <Field label="Note" name="note" className="w-48" />
        <button className="btn-secondary px-4 py-2.5" disabled={stockPending}>Record</button>

      </form>
      <Result state={stockState} />
    </li>
  );
}

// ─── Images ─────────────────────────────────────────────────────────────────

type Img = { id: string; publicId: string; alt: string; optionValueId: string | null };

export function ImageManager({
  productId,
  productName,
  images,
  colourValues,
}: {
  productId: string;
  productName: string;
  images: Img[];
  colourValues: ColourValue[];
}) {
  const [status, setStatus] = useState<string | null>(null);
  const [uploadColour, setUploadColour] = useState("");
  const uploading = status !== null;
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const list = Array.from(files).slice(0, 10);
    const errors: string[] = [];
    try {
      for (const [n, file] of list.entries()) {
        const of = list.length > 1 ? ` ${n + 1} of ${list.length}` : "";
        setStatus(`Uploading${of}…`);
        const result = await uploadPhoto(file, () => getUploadSignature(productId), (p) => setStatus(`Uploading${of} · ${p}%`));
        if ("error" in result) {
          errors.push(result.error);
          continue;
        }
        setStatus(`Saving${of}…`);
        try {
          await withTimeout(addImage(productId, result.publicId, productName, uploadColour || null), 45_000);
        } catch {
          errors.push(`${file.name} uploaded but didn’t save to the product. Refresh the page to check, then try again.`);
        }
      }
    } finally {
      setStatus(null);
      setError(errors.length ? errors.join(" ") : null);
    }
  }

  return (
    <div className="space-y-4">
      {colourValues.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Which colour are these photos?</legend>
          <p className="mb-3 text-xs text-muted">Pick the colour first, then upload. When a customer chooses that colour, the shop shows its photos.</p>
          <div className="flex flex-wrap gap-2">
            {[{ id: "", value: "Any colour", swatchHex: null }, ...colourValues].map((c) => (
              <label key={c.id || "any"} className="flex cursor-pointer select-none items-center gap-2 rounded-full border border-rule bg-white px-3.5 py-2 text-sm transition-colors hover:border-ink has-checked:border-ink has-checked:bg-ink has-checked:text-on-ink has-focus-visible:outline-2 has-focus-visible:outline-ink">
                <input type="radio" name="uploadColour" value={c.id} checked={uploadColour === c.id} onChange={() => setUploadColour(c.id)} className="sr-only" />
                {c.swatchHex && <span aria-hidden className="size-4 rounded-full border border-black/15" style={{ background: c.swatchHex }} />}
                {c.value}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-none border-2 border-dashed border-rule bg-white px-6 py-8 text-center text-sm hover:border-ink">
        <span className="font-semibold">
          {status ?? (uploadColour ? `Upload ${colourValues.find((c) => c.id === uploadColour)?.value} photos` : "Upload photos")}
        </span>
        <span className="text-xs text-muted">Photos from your phone are fine · portrait 4:5 works best</span>
        <input type="file" accept={PHOTO_ACCEPT} multiple className="sr-only" disabled={uploading} onChange={(e) => upload(e.target.files)} />
      </label>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <ul className="grid gap-4 f-sm:grid-cols-2 f-xl:grid-cols-3">
        {images.map((img, i) => (
          <li key={img.id} className="rounded-none border border-rule bg-white p-3">
            <ProductImage publicId={img.publicId} alt={img.alt} sizes="240px" />
            <ImageMeta image={img} colourValues={colourValues} />
            <div className="mt-2 flex gap-3 text-xs">
              <button type="button" disabled={i === 0} onClick={() => start(async () => { await moveImage(img.id, "up"); })} className="underline disabled:opacity-30">← Earlier</button>
              <button type="button" disabled={i === images.length - 1} onClick={() => start(async () => { await moveImage(img.id, "down"); })} className="underline disabled:opacity-30">Later →</button>
              <button type="button" onClick={() => confirm("Remove this image?") && start(async () => { await deleteImage(img.id); })} className="ml-auto text-danger underline">Remove</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

type ColourValue = { id: string; value: string; swatchHex: string | null };

function ImageMeta({ image, colourValues }: { image: Img; colourValues: ColourValue[] }) {
  const [state, action, pending] = useActionState(updateImage, {});
  const colour = colourValues.find((c) => c.id === image.optionValueId);
  return (
    <form action={action} className="mt-3 space-y-2">
      <input type="hidden" name="imageId" value={image.id} />
      {colourValues.length > 0 && (
        <label className="block">
          <span className="label mb-2 flex items-center gap-2 text-ink-soft">
            Colour in this photo
            {colour?.swatchHex && <span aria-hidden className="size-3.5 rounded-full border border-black/15" style={{ background: colour.swatchHex }} />}
          </span>
          <select
            name="optionValueId"
            defaultValue={image.optionValueId ?? ""}
            onChange={(e) => e.currentTarget.form?.requestSubmit()}
            className="input py-2 text-sm"
          >
            <option value="">Any colour (shown for all)</option>
            {colourValues.map((v) => <option key={v.id} value={v.id}>{v.value}</option>)}
          </select>
        </label>
      )}
      <Field label="Photo description" name="alt" defaultValue={image.alt} hint="For people using screen readers, e.g. “Wine midi dress, front”" />
      <button className="text-xs underline" disabled={pending}>Save description</button>
      <Result state={state} />
    </form>
  );
}
