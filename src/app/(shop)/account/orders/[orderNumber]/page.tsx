import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OrderTimeline } from "@/components/account/order-timeline";
import { getOrder } from "@/lib/account/queries";
import { requireCustomer } from "@/lib/auth/session";
import { formatNaira } from "@/lib/money";
import { formatAddress, reconcilePendingOrders, type ShippingAddress } from "@/lib/orders/service";
import { STATUS_LABEL } from "@/lib/orders/status";

export const metadata: Metadata = { title: "Order details", robots: { index: false } };

const dateFmt = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "long", year: "numeric" });

export default function OrderPage(props: PageProps<"/account/orders/[orderNumber]">) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse bg-wash" />}>
      <OrderDetail params={props.params} />
    </Suspense>
  );
}

async function OrderDetail({ params }: Pick<PageProps<"/account/orders/[orderNumber]">, "params">) {
  const { orderNumber } = await params;
  const { customer } = await requireCustomer(`/account/orders/${orderNumber}`);
  await reconcilePendingOrders({ customerId: customer.id, orderNumber: decodeURIComponent(orderNumber) }, 1);
  const order = await getOrder(customer.id, decodeURIComponent(orderNumber));
  if (!order) notFound();

  const address = order.shippingAddress as ShippingAddress & { redacted?: boolean };
  const zone = order.deliveryZoneSnapshot as { name: string; etaText: string };

  return (
    <div className="space-y-10">
      <div>
        <Link href="/account/orders" className="text-sm text-muted hover:text-body">← All orders</Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="title-section">{order.orderNumber}</h2>
            <p className="mt-1 text-sm text-muted">Placed {dateFmt.format(order.createdAt)}</p>
          </div>
          <p className="label text-ink-soft">{STATUS_LABEL[order.status]}</p>
        </div>
      </div>

      {order.status === "PENDING_PAYMENT" ? (
        order.payments[0]?.provider === "transfer" ? (
          <div className="bg-wash p-4 text-sm">
            <p>{order.payments[0].submittedAt ? "We’re checking your bank transfer. You’ll get an email once it’s confirmed." : "This order is waiting for your bank transfer."}</p>
            <Link href={`/checkout/confirmation/${order.payments[0].reference}`} className="btn-pink mt-4">
              {order.payments[0].submittedAt ? "Message us on WhatsApp" : "Finish paying"}
            </Link>
          </div>
        ) : (
          <p className="bg-wash p-4 text-sm">
            We’re still confirming payment for this order.{" "}
            <Link href="/account/orders" className="underline underline-offset-4">Refresh</Link> in a moment.
          </p>
        )
      ) : (
        <section aria-labelledby="tracking">
          <h3 id="tracking" className="sr-only">Tracking</h3>
          <OrderTimeline status={order.status} events={order.events} />
          {(order.courierName || order.trackingNumber) && (
            <div className="mt-6 bg-wash p-4 text-sm rounded-none">
              <p className="label text-ink-soft">Courier</p>
              <p className="mt-2">
                {order.courierName}
                {order.trackingNumber && <> · Tracking number <span className="font-semibold">{order.trackingNumber}</span></>}
              </p>
              {order.trackingUrl?.startsWith("https://") && (
                <a href={order.trackingUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block underline underline-offset-4">
                  Track with the courier
                </a>
              )}
            </div>
          )}
        </section>
      )}

      <section aria-labelledby="items">
        <h3 id="items" className="label text-ink-soft">Items</h3>
        <ul className="mt-4 divide-y divide-rule border-y border-rule">
          {order.items.map((i) => (
            <li key={i.id} className="flex justify-between gap-4 py-4 text-sm">
              <span>
                {i.productName}
                <span className="block text-muted">{i.variantLabel} × {i.quantity} · {formatNaira(i.unitPrice)} each</span>
              </span>
              <span>{formatNaira(i.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatNaira(order.subtotal)}</dd></div>
          {order.discountTotal > 0 && <div className="flex justify-between"><dt>Discount</dt><dd>−{formatNaira(order.discountTotal)}</dd></div>}
          <div className="flex justify-between"><dt>Delivery ({zone.name})</dt><dd>{formatNaira(order.deliveryFee)}</dd></div>
          <div className="flex justify-between text-base font-semibold"><dt>Total</dt><dd>{formatNaira(order.total)}</dd></div>
        </dl>
      </section>

      {!address.redacted && (
        <section aria-labelledby="delivery" className="grid gap-6 bg-wash p-6 text-sm f-sm:grid-cols-2 rounded-none">
          <div>
            <h3 id="delivery" className="label text-ink-soft">Delivering to</h3>
            <p className="mt-2 leading-relaxed">{formatAddress(address)}</p>
          </div>
          <div>
            <p className="label text-ink-soft">Delivery estimate</p>
            <p className="mt-2">{zone.etaText}</p>
          </div>
        </section>
      )}

      <p className="text-sm text-muted">
        Questions about this order? <Link href="/contact" className="underline underline-offset-4">Contact us</Link> and quote {order.orderNumber}.
      </p>
    </div>
  );
}
