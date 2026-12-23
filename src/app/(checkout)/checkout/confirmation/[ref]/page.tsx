import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PaymentPoller } from "@/components/checkout/payment-poller";
import { requireCustomer } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatNaira } from "@/lib/money";
import { formatAddress, type ShippingAddress } from "@/lib/orders/service";

export const metadata: Metadata = { title: "Order confirmation", robots: { index: false } };

export default function ConfirmationPage(props: PageProps<"/checkout/confirmation/[ref]">) {
  return (
    <section className="container-page max-w-3xl py-12 sm:py-16">
      <Suspense fallback={<div className="h-64 animate-pulse bg-wash" />}>
        <Confirmation params={props.params} />
      </Suspense>
    </section>
  );
}

async function Confirmation({ params }: Pick<PageProps<"/checkout/confirmation/[ref]">, "params">) {
  const { ref } = await params;
  const { customer } = await requireCustomer();
  const payment = await db.payment.findUnique({
    where: { reference: decodeURIComponent(ref) },
    include: { order: { include: { items: true } } },
  });
  // Only the customer who placed the order can see it (TRD §8.2).
  if (!payment || payment.order.customerId !== customer.id) notFound();
  const order = payment.order;

  if (order.status === "PENDING_PAYMENT" && !order.needsAttention) {
    return <PaymentPoller reference={payment.reference} />;
  }

  if (order.status === "CANCELLED" || (order.status === "PENDING_PAYMENT" && order.needsAttention)) {
    const review = order.needsAttention;
    return (
      <div className="text-center">
        <p className="text-sm font-bold">{review ? "Payment under review" : "Payment not completed"}</p>
        <h1 className="title-page mt-6">
          {review ? "We’re checking your payment." : "Your payment didn’t go through."}
        </h1>
        <p className="mt-4 text-muted">
          {review
            ? `Order ${order.orderNumber}: our team will confirm it and email you shortly. Please don’t pay again.`
            : "No money was taken for this attempt. Your bag is saved, so you can try again."}
        </p>
        <Link href={review ? "/contact" : "/cart"} className="btn-primary mt-10">
          {review ? "Contact us" : "Return to bag"}
        </Link>
      </div>
    );
  }

  const address = order.shippingAddress as ShippingAddress;
  const zone = order.deliveryZoneSnapshot as { name: string; etaText: string };
  return (
    <div>
      <p className="text-sm font-bold text-success">Payment confirmed</p>
      <h1 className="title-page mt-4">Thank you, {address.fullName.split(" ")[0]}.</h1>
      <p className="mt-4 text-muted">
        Order <span className="font-semibold text-body">{order.orderNumber}</span> is confirmed. A receipt is on its way to {order.email}.
      </p>
      {order.needsAttention && (
        <p className="mt-6 bg-pink/50 p-4 text-sm rounded-none">
          One or more items need checking by our team. We’ll contact you shortly about your order.
        </p>
      )}

      <ul className="mt-10 divide-y divide-rule border-y border-rule">
        {order.items.map((i) => (
          <li key={i.id} className="flex justify-between gap-4 py-4 text-sm">
            <span>
              {i.productName}
              <span className="block text-muted">{i.variantLabel} × {i.quantity}</span>
            </span>
            <span>{formatNaira(i.lineTotal)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-6 space-y-2 text-sm">
        <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatNaira(order.subtotal)}</dd></div>
        <div className="flex justify-between"><dt>Delivery ({zone.name})</dt><dd>{formatNaira(order.deliveryFee)}</dd></div>
        <div className="flex justify-between text-base font-semibold"><dt>Total paid</dt><dd>{formatNaira(order.total)}</dd></div>
      </dl>

      <div className="mt-10 grid gap-6 bg-wash p-6 text-sm sm:grid-cols-2 rounded-none">
        <div>
          <p className="label text-ink-soft">Delivering to</p>
          <p className="mt-2 leading-relaxed">{formatAddress(address)}</p>
        </div>
        <div>
          <p className="label text-ink-soft">Expected</p>
          <p className="mt-2">{zone.etaText}</p>
        </div>
      </div>

      <div className="mt-10 flex flex-wrap gap-4">
        <Link href={`/account/orders/${order.orderNumber}`} className="btn-primary">Track order</Link>
        <Link href="/shop" className="btn-secondary">Continue shopping</Link>
      </div>
    </div>
  );
}
