"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addToCart } from "@/lib/cart/actions";
import type { ProductDetail, VariantStock } from "@/lib/catalogue/product";
import { formatNaira } from "@/lib/money";
import { Price } from "./price";
import { useSelection } from "./selection-context";

type Props = {
  productName: string;
  options: ProductDetail["options"];
  variants: ProductDetail["variants"];
  stock: VariantStock;
};

export function VariantPicker({ productName, options, variants, stock }: Props) {
  const { selection, setSelection } = useSelection();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [added, setAdded] = useState<{ label: string; price: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const units = (variantId: string) => stock[variantId]?.available ?? 0;

  // Variants consistent with the current selection, ignoring one option.
  const matching = (except?: string) =>
    variants.filter((v) =>
      Object.entries(selection).every(
        ([optionId, valueId]) => optionId === except || v.optionValueIds.includes(valueId),
      ),
    );

  const complete = options.every((o) => selection[o.id]);
  const variant = complete ? matching()[0] : options.length === 0 ? variants[0] : undefined;
  const available = variant ? units(variant.id) : 0;
  const threshold = variant ? (stock[variant.id]?.lowStockThreshold ?? 0) : 0;

  const prices = variants.map((v) => v.price);
  const minPrice = Math.min(...prices);

  return (
    <div className="space-y-7">
      <p className="text-xl" aria-live="polite">
        {variant ? (
          <Price amount={variant.price} compareAt={variant.compareAtPrice} />
        ) : (
          <>
            {Math.max(...prices) !== minPrice && <span className="text-muted">From </span>}
            {formatNaira(minPrice)}
          </>
        )}
      </p>

      {options.length === 0 && (
        // Nothing to choose: say so, rather than leave shoppers looking for a size.
        <p className="text-sm">
          <span className="label mr-2 text-ink-soft">Size</span>One size
        </p>
      )}

      {options.map((option) => {
        const candidates = matching(option.id);
        const selectedValue = option.values.find((v) => v.id === selection[option.id]);
        const isColour = /colou?r/i.test(option.name);
        return (
          <fieldset key={option.id}>
            <legend className="label mb-3 text-ink-soft">
              {option.name}
              {selectedValue && <span className="ml-2 normal-case tracking-normal text-body">{selectedValue.value}</span>}
            </legend>
            <div role="radiogroup" className="flex flex-wrap gap-2">
              {option.values.map((value) => {
                const withValue = candidates.filter((v) => v.optionValueIds.includes(value.id));
                const exists = withValue.length > 0;
                const inStock = withValue.some((v) => units(v.id) > 0);
                const checked = selection[option.id] === value.id;
                return (
                  <button
                    key={value.id}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    disabled={!exists}
                    aria-label={`${value.value}${exists && !inStock ? " (sold out)" : ""}`}
                    onClick={() => {
                      const next = { ...selection, [option.id]: value.id };
                      // Drop choices that no longer form a real combination.
                      for (const o of options) {
                        if (o.id === option.id || !next[o.id]) continue;
                        const ok = variants.some((v) =>
                          Object.values(next).every((id) => v.optionValueIds.includes(id)),
                        );
                        if (!ok) delete next[o.id];
                      }
                      setSelection(next);
                    }}
                    className={[
                      "relative flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border px-4 text-sm transition-colors",
                      checked ? "border-ink bg-ink text-paper" : "border-rule bg-white hover:border-ink",
                      !exists ? "cursor-not-allowed opacity-30" : "",
                      exists && !inStock ? "text-muted line-through" : "",
                    ].join(" ")}
                  >
                    {isColour && value.swatchHex && (
                      <span aria-hidden className="size-4 rounded-full border border-black/10" style={{ background: value.swatchHex }} />
                    )}
                    {value.value}
                  </button>
                );
              })}
            </div>
          </fieldset>
        );
      })}

      <p className="min-h-5 text-sm" aria-live="polite">
        {variant ? (
          available === 0 ? (
            <span className="text-muted">Sold out in this option</span>
          ) : available <= threshold ? (
            <span className="font-semibold text-pink-ink">Only {available} left</span>
          ) : (
            <span className="text-success">In stock</span>
          )
        ) : (
          <span className="text-muted">Choose {options.filter((o) => !selection[o.id]).map((o) => o.name.toLowerCase()).join(" and ")}</span>
        )}
      </p>

      <button
        type="button"
        className="btn-primary w-full"
        disabled={!variant || available === 0 || pending}
        onClick={() => {
          if (!variant) return;
          setError(null);
          startTransition(async () => {
            const result = await addToCart(variant.id);
            if (!result.ok) {
              setError(result.error);
              return;
            }
            const label = options
              .map((o) => o.values.find((v) => v.id === selection[o.id])?.value)
              .filter(Boolean)
              .join(" / ");
            setAdded({ label, price: variant.price });
            router.refresh(); // updates the bag count in the header
          });
        }}
      >
        {pending ? "Adding…" : variant && available === 0 ? "Sold out" : "Add to bag"}
      </button>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      {added && (
        <div
          role="status"
          aria-label="Added to bag"
          className="fixed inset-x-0 bottom-0 z-50 rounded-none border-t-2 border-ink bg-paper p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] shadow-[0_-8px_30px_rgba(10,10,10,0.12)] transition-[translate,opacity] duration-300 ease-out starting:translate-y-full motion-reduce:transition-none sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-96 sm:rounded-none sm:border-2 sm:border-ink sm:p-6 sm:starting:translate-y-3 sm:starting:opacity-0"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="label text-success">Added to your bag</p>
              <p className="mt-2 font-medium">{productName}</p>
              {added.label && <p className="text-sm text-muted">{added.label}</p>}
              <p className="mt-1 text-sm">{formatNaira(added.price)}</p>
            </div>
            <button type="button" onClick={() => setAdded(null)} className="label -m-2 p-3" aria-label="Close">
              <span aria-hidden>✕</span>
            </button>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <Link href="/cart" className="btn-secondary px-3">View bag</Link>
            <Link href="/checkout" className="btn-primary px-3">Checkout</Link>
          </div>
        </div>
      )}
    </div>
  );
}
