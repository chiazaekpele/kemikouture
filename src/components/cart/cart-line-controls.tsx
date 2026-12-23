"use client";

import { useState, useTransition } from "react";
import { updateCartQuantity } from "@/lib/cart/actions";

export function CartLineControls({ itemId, quantity, max }: { itemId: string; quantity: number; max: number }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const set = (q: number) =>
    startTransition(async () => {
      setError(null);
      const r = await updateCartQuantity(itemId, q);
      if (!r.ok) setError(r.error);
    });

  return (
    <div className={`transition-opacity ${pending ? "opacity-50" : ""}`} aria-busy={pending}>
      <div className="flex items-center gap-4">
        <div className="flex items-center rounded-full border border-rule">
          <button type="button" className="size-11 rounded-full transition-colors hover:bg-wash active:bg-rule disabled:opacity-30" onClick={() => set(quantity - 1)} disabled={pending} aria-label="Decrease quantity">−</button>
          <span className="w-8 text-center text-sm figures" aria-live="polite" aria-label={`Quantity ${quantity}`}>{quantity}</span>
          <button type="button" className="size-11 rounded-full transition-colors hover:bg-wash active:bg-rule disabled:opacity-30" onClick={() => set(quantity + 1)} disabled={pending || quantity >= max} aria-label="Increase quantity">+</button>
        </div>
        <button type="button" className="text-sm text-muted underline underline-offset-4 hover:text-body" onClick={() => set(0)} disabled={pending}>
          Remove
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-danger">{error}</p>}
    </div>
  );
}
