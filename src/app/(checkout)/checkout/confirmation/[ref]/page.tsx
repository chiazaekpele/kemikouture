import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PaymentPoller } from "@/components/checkout/payment-poller";
import { TransferPanel } from "@/components/checkout/transfer-panel";
import { requireCustomer } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatNaira } from "@/lib/money";
import { site } from "@/lib/site";
import { formatAddress, type ShippingAddress } from "@/lib/orders/service";
import { transferWhatsAppText } from "@/lib/orders/transfer";
import { bankDetails, getSiteSettings } from "@/lib/settings";

const timeFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", hour: "numeric", minute: "2-digit", hour12: true });

export const metadata: Metadata = { title: "Order confirmation", robots: { index: false } };

export default function ConfirmationPage(props: PageProps<"/checkout/confirmation/[ref]">) {
  return (
    <section className="container-page max-w-3xl py-12 f-sm:py-16">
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
  const transfer = payment.provider === "transfer";

  if (transfer && order.status === "PENDING_PAYMENT") {
    const settings = await getSiteSettings();
    if (payment.submittedAt) {
      const text = transferWhatsAppText({ ...order, payment });
      return (
        <div>
          <p className="text-sm font-bold">Payment sent for checking</p>
          <h1 className="title-page mt-4">Now send it to us on WhatsApp.</h1>
          <p className="mt-4 text-muted">
            Order <span className="font-semibold text-body">{order.orderNumber}</span> is held for you while we check your transfer. Tap below: your order details are already written out, so just press send
            {payment.receiptImageId ? "" : " and attach your receipt screenshot"}.
          </p>
          {settings.whatsapp ? (
            <a href={`https://wa.me/${settings.whatsapp}?text=${encodeURIComponent(text)}`} className="btn-pink mt-8 w-full f-sm:w-auto" target="_blank" rel="noopener noreferrer">
              Send to {site.name} on WhatsApp
            </a>
          ) : (
            <p className="mt-8 text-sm">We’ll check your transfer and email {order.email} once it’s confirmed.</p>
          )}
          <p className="mt-6 text-sm text-muted">We’ll email {order.email} as soon as your payment is confirmed.</p>
          <div className="mt-10 flex flex-wrap gap-4">
            <Link href={`/account/orders/${order.orderNumber}`} className="btn-secondary">View order</Link>
            <Link href="/shop" className="btn-secondary">Continue shopping</Link>
          </div>
        </div>
      );
    }
    const bank = bankDetails(settings);
    if (!bank) {
      return (
        <div className="text-center">
          <h1 className="title-page">Payment details are on their way.</h1>
          <p className="mt-4 text-muted">Order {order.orderNumber} is saved. Please contact us to get the account to pay into.</p>
          <Link href="/contact" className="btn-primary mt-10">Contact us</Link>
        </div>
      );
    }
    const uploadsEnabled = Boolean(process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
    return (
      <TransferPanel
        reference={payment.reference}
        orderNumber={order.orderNumber}
        amount={order.total}
        bank={bank}
        payBy={timeFmt.format(order.reservationExpiresAt).replace(/\s/g, "").toLowerCase()}
        uploadsEnabled={uploadsEnabled}
      />
    );
  }

  if (order.status === "PENDING_PAYMENT" && !order.needsAttention) {
    return <PaymentPoller reference={payment.reference} />;
  }

  if (order.status === "CANCELLED" || (order.status === "PENDING_PAYMENT" && order.needsAttention)) {
    const review = order.needsAttention;
    return (
      <div className="text-center">
        <p className="text-sm font-bold">{review ? "Payment under review" : "Payment not completed"}</p>
        <h1 className="title-page mt-6">
          {review ? "We’re checking your payment." : transfer ? "This order was cancelled." : "Your payment didn’t go through."}
        </h1>
        <p className="mt-4 text-muted">
          {review
            ? `Order ${order.orderNumber}: our team will confirm it and email you shortly. Please don’t pay again.`
            : transfer
              ? `Order ${order.orderNumber} wasn’t paid in time or the payment couldn’t be found. If you did pay, contact us with your order number and receipt.`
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

      <div className="mt-10 grid gap-6 bg-wash p-6 text-sm f-sm:grid-cols-2 rounded-none">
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
