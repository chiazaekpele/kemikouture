import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { ProductImage } from "@/components/product/product-image";
import { requireCustomer } from "@/lib/auth/session";
import { getCartSummary } from "@/lib/cart/cart";
import { db } from "@/lib/db";
import { formatNaira } from "@/lib/money";
import { bankDetails, getSiteSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default function CheckoutPage() {
  return (
    <section className="container-page py-10 f-sm:py-14">
      <PageHeader title="Checkout" />
      <Suspense fallback={<div className="mt-10 h-96 animate-pulse bg-wash" />}>
        <Checkout />
      </Suspense>
    </section>
  );
}

async function Checkout() {
  const { user, customer } = await requireCustomer("/checkout");
  const cart = await getCartSummary();
  if (cart.lines.length === 0 || !cart.canCheckout) redirect("/cart");

  if (!bankDetails(await getSiteSettings())) {
    return (
      <div className="mt-10 max-w-xl">
        <p className="text-lg">Checkout opens very soon. Your bag is saved, so come back in a little while, or message us to order now.</p>
        <Link href="/contact" className="btn-primary mt-8">Contact us</Link>
      </div>
    );
  }

  const [addresses, zones] = await Promise.all([
    db.address.findMany({
      where: { customerId: customer.id },
      orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
      select: { id: true, fullName: true, phone: true, line1: true, line2: true, city: true, state: true, lga: true, landmark: true },
    }),
    db.deliveryZone.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true, fee: true, etaText: true, states: true, lgas: true, isPickup: true },
    }),
  ]);

  return (
    <div className="mt-10">
      <details className="mb-10 border-y border-rule py-4 f-lg:hidden">
        <summary className="label flex cursor-pointer justify-between">
          Your items ({cart.count}) <span>{formatNaira(cart.subtotal)}</span>
        </summary>
        <Items cart={cart} />
      </details>
      <div className="hidden f-lg:block">
        <h2 className="label text-ink-soft">Your items</h2>
        <Items cart={cart} />
        <Link href="/cart" className="mt-3 inline-block text-sm text-muted underline underline-offset-4">Edit bag</Link>
      </div>
      <div className="mt-10">
        <CheckoutForm
          addresses={addresses}
          zones={zones}
          subtotal={cart.subtotal}
          defaultName={customer.fullName || (user.name ?? "")}
          defaultPhone={customer.phone}
          defaultCity={customer.lga}
          defaultState={customer.state}
          defaultLga={customer.lga}
        />
      </div>
    </div>
  );
}

function Items({ cart }: { cart: Awaited<ReturnType<typeof getCartSummary>> }) {
  return (
    <ul className="mt-4 flex gap-4 overflow-x-auto">
      {cart.lines.map((l) => (
        <li key={l.id} className="w-28 shrink-0 text-xs">
          <ProductImage publicId={l.imagePublicId} alt={l.productName} sizes="112px" />
          <p className="mt-2 line-clamp-2">{l.productName}</p>
          <p className="text-muted">{l.variantLabel} × {l.quantity}</p>
        </li>
      ))}
    </ul>
  );
}
