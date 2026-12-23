import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import Link from "next/link";
import { Suspense } from "react";
import { CartLineControls } from "@/components/cart/cart-line-controls";
import { ListItem, Placeholder, Reveal } from "@/components/motion";
import { ProductImage } from "@/components/product/product-image";
import { getCustomerUser } from "@/lib/auth/session";
import { acceptPriceChanges } from "@/lib/cart/actions";
import { getCartSummary } from "@/lib/cart/cart";
import { formatNaira } from "@/lib/money";

export const metadata: Metadata = { title: "Your bag", robots: { index: false } };

export default function CartPage() {
  return (
    <section className="container-page py-12 f-sm:py-16">
      <PageHeader title="Your bag" />
      <Suspense fallback={<Placeholder><div className="mt-10 h-64 animate-pulse rounded-none bg-wash" /></Placeholder>}>
        <Reveal>
          <Cart />
        </Reveal>
      </Suspense>
    </section>
  );
}

async function Cart() {
  const [cart, user] = await Promise.all([getCartSummary(), getCustomerUser()]);

  if (cart.lines.length === 0) {
    return (
      <div className="mt-10 rounded-none border border-rule px-6 py-16 text-center">
        <p className="title-card">Your bag is empty.</p>
        <Link href="/shop" className="btn-primary mt-8">Start shopping</Link>
      </div>
    );
  }

  const priceChanged = cart.lines.some((l) => l.priceChanged);
  // Checkout needs an account (PRD CO-2); signed-out shoppers sign in and come straight back.
  const checkoutHref = user ? "/checkout" : "/auth/sign-in?redirectTo=%2Fcheckout";

  return (
    <div className="mt-10 grid gap-12 f-lg:grid-cols-[1fr_360px]">
      <div>
        {priceChanged && (
          <form action={acceptPriceChanges} className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-none bg-pink/50 px-4 py-3 text-sm">
            <span>Some prices have changed since you added these items.</span>
            <button type="submit" className="label border-b border-ink">OK</button>
          </form>
        )}
        <ul className="divide-y divide-rule border-y border-rule">
          {cart.lines.map((line) => (
            <ListItem key={line.id}>
            <li className="grid grid-cols-[96px_1fr] gap-4 py-6 f-sm:grid-cols-[120px_1fr_auto]">
              <Link href={`/products/${line.productSlug}`} className="overflow-hidden rounded-none">
                <ProductImage publicId={line.imagePublicId} alt={line.productName} sizes="120px" />
              </Link>
              <div className="space-y-2">
                <Link href={`/products/${line.productSlug}`} className="break-words font-medium hover:underline">{line.productName}</Link>
                {line.variantLabel && <p className="text-sm text-muted">{line.variantLabel}</p>}
                <p className="text-sm">
                  {formatNaira(line.unitPrice)}
                  {line.priceChanged && <span className="ml-2 text-xs text-pink-ink">Price updated</span>}
                </p>
                {line.problem === "unavailable" && <p className="text-sm text-danger">No longer available. Please remove it to continue.</p>}
                {line.problem === "insufficient" && <p className="text-sm text-danger">Only {line.available} left. Please reduce the quantity.</p>}
                <div className="pt-2">
                  <CartLineControls itemId={line.id} quantity={line.quantity} max={Math.min(10, line.available)} />
                </div>
              </div>
              <p className="hidden text-right font-medium figures f-sm:block">{formatNaira(line.lineTotal)}</p>
            </li>
            </ListItem>
          ))}
        </ul>
      </div>

      <aside className="h-fit bg-wash p-6 f-lg:sticky f-lg:top-28 rounded-none">
        <h2 className="label text-ink-soft">Summary</h2>
        <dl className="mt-6 space-y-3 text-sm figures">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatNaira(cart.subtotal)}</dd></div>
          <div className="flex justify-between text-muted"><dt>Delivery</dt><dd>Calculated at checkout</dd></div>
        </dl>
        {cart.canCheckout ? (
          <Link href={checkoutHref} className="btn-primary mt-8 w-full">
            {user ? "Checkout" : "Sign in to checkout"}
          </Link>
        ) : (
          <p className="mt-8 text-sm text-danger">Please resolve the items marked above to continue.</p>
        )}
        <Link href="/shop" className="mt-4 block text-center text-sm text-muted underline underline-offset-4">Continue shopping</Link>
      </aside>
    </div>
  );
}
