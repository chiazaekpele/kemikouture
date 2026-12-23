import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Placeholder, Reveal } from "@/components/motion";
import { PageHeader } from "@/components/layout/page-header";
import { ProductGrid } from "@/components/product/product-card";
import { listSavedProductIds } from "@/lib/account/queries";
import { requireCustomer } from "@/lib/auth/session";
import { getProductCardsByIds } from "@/lib/catalogue/queries";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };

export default function WishlistPage() {
  return (
    <section className="container-page py-12 sm:py-16">
      <PageHeader title="Wishlist" />
      <div className="mt-10">
        <Suspense fallback={<Placeholder><div className="h-64 animate-pulse rounded-none bg-wash" /></Placeholder>}>
          <Reveal>
            <Saved />
          </Reveal>
        </Suspense>
      </div>
    </section>
  );
}

async function Saved() {
  const { customer } = await requireCustomer("/wishlist");
  const products = await getProductCardsByIds(await listSavedProductIds(customer.id));
  if (products.length === 0) {
    return (
      <div className="rounded-none border border-rule px-6 py-16 text-center">
        <p className="title-card">Your wishlist is empty.</p>
        <p className="mt-3 text-muted">Tap “Add to wishlist” on any piece to keep it here.</p>
        <Link href="/shop" className="btn-primary mt-8">Browse the shop</Link>
      </div>
    );
  }
  // Cards show "Sold out" / "Low stock" so the wishlist doubles as a stock watchlist (PRD A-4).
  return <ProductGrid products={products} />;
}
