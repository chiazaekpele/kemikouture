import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { OrderList } from "@/components/account/order-list";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Placeholder, Reveal } from "@/components/motion";
import { listAddresses, listOrders, listSavedProductIds } from "@/lib/account/queries";
import { requireCustomer } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { reconcilePendingOrders } from "@/lib/orders/service";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

export default function AccountPage() {
  return (
    <Suspense fallback={<Placeholder><div className="h-64 animate-pulse rounded-none bg-wash" /></Placeholder>}>
      <Reveal>
        <Overview />
      </Reveal>
    </Suspense>
  );
}

async function Overview() {
  const { user, customer } = await requireCustomer("/account");
  await reconcilePendingOrders({ customerId: customer.id }, 3);
  const [orders, saved, addresses] = await Promise.all([
    listOrders(customer.id, 3),
    listSavedProductIds(customer.id),
    listAddresses(customer.id),
  ]);
  const firstName = (customer.fullName || user.name || "").split(" ")[0];

  return (
    <div className="space-y-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="title-card">{firstName ? `Welcome back, ${firstName}.` : "Welcome back."}</p>
          <p className="mt-1 break-all text-sm text-muted">{user.email}</p>
        </div>
        <SignOutButton />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <Tile href="/account/orders" label="Orders" value={orders.length ? "View history" : "None yet"} />
        <Tile href="/wishlist" label="Wishlist" value={`${saved.length} ${saved.length === 1 ? "piece" : "pieces"}`} />
        <Tile href="/account/profile" label="Addresses" value={`${addresses.length} saved`} />
      </div>

      <div>
        <div className="flex items-end justify-between">
          <h2 className="title-card">Recent orders</h2>
          {orders.length > 0 && <Link href="/account/orders" className="label border-b border-ink pb-0.5">All orders</Link>}
        </div>
        <div className="mt-6">
          {orders.length > 0 ? (
            <OrderList orders={orders} />
          ) : (
            <p className="text-muted">
              You haven’t placed an order yet. <Link href="/shop" className="underline underline-offset-4">Start shopping</Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function Tile({ href, label, value }: { href: string; label: string; value: string }) {
  return (
    <Link href={href} className="block rounded-none bg-wash p-5 transition-[background-color,scale] duration-200 hover:bg-rule/60 active:scale-[0.98] sm:p-6">
      <p className="label text-ink-soft">{label}</p>
      <p className="title-card mt-3">{value}</p>
    </Link>
  );
}
