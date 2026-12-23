import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Placeholder, Reveal } from "@/components/motion";
import { OrderList } from "@/components/account/order-list";
import { listOrders } from "@/lib/account/queries";
import { requireCustomer } from "@/lib/auth/session";
import { reconcilePendingOrders } from "@/lib/orders/service";

export const metadata: Metadata = { title: "Your orders", robots: { index: false } };

export default function OrdersPage() {
  return (
    <Suspense fallback={<Placeholder><div className="h-64 animate-pulse rounded-none bg-wash" /></Placeholder>}>
      <Reveal>
        <Orders />
      </Reveal>
    </Suspense>
  );
}

async function Orders() {
  const { customer } = await requireCustomer("/account/orders");
  await reconcilePendingOrders({ customerId: customer.id }, 3);
  const orders = await listOrders(customer.id);
  if (orders.length === 0) {
    return (
      <div className="rounded-none border border-rule px-6 py-16 text-center">
        <p className="title-card">No orders yet.</p>
        <Link href="/shop" className="btn-primary mt-8">Start shopping</Link>
      </div>
    );
  }
  return <OrderList orders={orders} />;
}
