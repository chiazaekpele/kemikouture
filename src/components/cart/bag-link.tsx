import Link from "next/link";
import { getCartSummary } from "@/lib/cart/cart";

export async function BagLink() {
  const { count } = await getCartSummary();
  return (
    <Link href="/cart" className="inline-flex items-center gap-1 text-[clamp(9px,1.04vw,0.9375rem)] font-bold">
      Bag
      {count > 0 && (
        <span aria-label={`, ${count} items`} className="figures grid h-6 min-w-6 place-items-center bg-pink px-1.5 text-xs text-ink">
          {count}
        </span>
      )}
    </Link>
  );
}
