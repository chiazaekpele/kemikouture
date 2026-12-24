import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { NoteForm, RefundForm, ResolveAttentionButton, StatusActions, TrackingForm, TransferDecision } from "@/components/admin/order-actions";
import { Badge, Card } from "@/components/admin/ui";
import { requireOwner } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatNaira } from "@/lib/money";
import { formatAddress, reconcilePendingOrders, type ShippingAddress } from "@/lib/orders/service";
import { STATUS_LABEL } from "@/lib/orders/status";
import { allowedTransitions } from "@/lib/orders/transitions";

export const metadata = { title: "Order" };

const dateFmt = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

export default function AdminOrderPage(props: PageProps<"/admin/orders/[orderNumber]">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <OrderDetail params={props.params} />
    </Suspense>
  );
}

async function OrderDetail({ params }: Pick<PageProps<"/admin/orders/[orderNumber]">, "params">) {
  await requireOwner();
  const { orderNumber } = await params;
  // An unpaid order may have been paid without the webhook reaching us.
  await reconcilePendingOrders({ orderNumber: decodeURIComponent(orderNumber) }, 1);
  const order = await db.order.findUnique({
    where: { orderNumber: decodeURIComponent(orderNumber) },
    include: {
      items: true,
      events: { orderBy: { createdAt: "desc" } },
      payments: { orderBy: { createdAt: "desc" } },
      refunds: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!order) notFound();

  const address = order.shippingAddress as ShippingAddress & { redacted?: boolean };
  const zone = order.deliveryZoneSnapshot as { name: string; etaText: string };
  const next = allowedTransitions(order.status);
  const refunded = order.refunds.filter((r) => r.status !== "FAILED").reduce((s, r) => s + r.amount, 0);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/orders" className="text-sm text-muted hover:text-body">← Orders</Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="title-page">{order.orderNumber}</h1>
          <Badge value={order.status} label={STATUS_LABEL[order.status]} />
          <span className="text-sm text-muted">Placed {dateFmt.format(order.createdAt)}</span>
        </div>
      </div>

      {order.needsAttention && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-none border border-pink-ink bg-pink/40 p-4 text-sm">
          <p><strong>Needs attention:</strong> {order.attentionReason}</p>
          <ResolveAttentionButton orderNumber={order.orderNumber} />
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card title="Items">
            <ul className="divide-y divide-rule text-sm">
              {order.items.map((i) => (
                <li key={i.id} className="flex justify-between gap-4 py-3">
                  <span>
                    {i.productName}
                    <span className="block text-xs text-muted">{i.variantLabel} · <span className="font-mono">{i.sku}</span> · {i.quantity} × {formatNaira(i.unitPrice)}</span>
                  </span>
                  <span>{formatNaira(i.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-1 border-t border-rule pt-4 text-sm">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatNaira(order.subtotal)}</dd></div>
              <div className="flex justify-between"><dt>Delivery ({zone.name})</dt><dd>{formatNaira(order.deliveryFee)}</dd></div>
              <div className="flex justify-between font-semibold"><dt>Total</dt><dd>{formatNaira(order.total)}</dd></div>
              {refunded > 0 && <div className="flex justify-between text-pink-ink"><dt>Refunded</dt><dd>−{formatNaira(refunded)}</dd></div>}
            </dl>
          </Card>

          {next.length > 0 && (
            <Card title="Update status">
              <StatusActions orderNumber={order.orderNumber} next={next} />
            </Card>
          )}

          <Card title="History">
            <ol className="space-y-3 text-sm">
              {order.events.map((e) => (
                <li key={e.id} className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
                  <span className="text-xs text-muted sm:w-36 sm:shrink-0">{dateFmt.format(e.createdAt)}</span>
                  <span>
                    {e.toStatus ? <strong>{STATUS_LABEL[e.toStatus]}</strong> : <strong className="capitalize">{e.type.replace(/_/g, " ")}</strong>}
                    {e.note && <span className="text-body/80">: {e.note}</span>}
                    {e.actorUserId ? <span className="text-xs text-muted"> · by owner</span> : <span className="text-xs text-muted"> · system</span>}
                  </span>
                </li>
              ))}
            </ol>
            <div className="mt-6 border-t border-rule pt-4">
              <NoteForm orderNumber={order.orderNumber} />
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Customer">
            {address.redacted ? (
              <p className="text-sm text-muted">Customer deleted their account. Personal details removed.</p>
            ) : (
              <div className="space-y-1 text-sm">
                <p className="font-semibold">{address.fullName}</p>
                <p><a href={`mailto:${order.email}`} className="underline">{order.email}</a></p>
                <p><a href={`tel:${order.phone}`} className="underline">{order.phone}</a></p>
                <p className="pt-2 leading-relaxed">{formatAddress(address)}</p>
                <p className="pt-2 text-xs text-muted">{zone.name} · {zone.etaText}</p>
              </div>
            )}
          </Card>

          <Card title="Payment">
            <ul className="space-y-3 text-sm">
              {order.payments.map((p) => (
                <li key={p.id}>
                  <Badge value={p.status === "PAID" ? "DELIVERED" : "PENDING_PAYMENT"} label={p.status} />{" "}
                  {formatNaira(p.amount)} {p.provider === "transfer" ? "by bank transfer" : `via ${p.provider}`}
                  {p.provider === "transfer" ? (
                    p.submittedAt ? (
                      <span className="mt-2 block space-y-1">
                        <span className="block">Their reference: <strong className="font-mono">{p.payerReference}</strong></span>
                        <span className="block text-xs text-muted">Sent {dateFmt.format(p.submittedAt)}</span>
                        {p.receiptImageId && process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME && (
                          <a
                            href={`https://res.cloudinary.com/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/image/upload/${p.receiptImageId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block font-bold underline underline-offset-4"
                          >
                            Open receipt screenshot
                          </a>
                        )}
                      </span>
                    ) : (
                      <span className="mt-1 block text-xs text-muted">Waiting for the customer to pay and send their reference.</span>
                    )
                  ) : (
                    <span className="block font-mono text-xs text-muted">{p.reference}</span>
                  )}
                </li>
              ))}
            </ul>
            {order.status === "PENDING_PAYMENT" && order.payments[0]?.provider === "transfer" && (
              <TransferDecision orderNumber={order.orderNumber} total={formatNaira(order.total)} />
            )}
          </Card>

          {order.refunds.length > 0 && (
            <Card title="Refunds">
              <ul className="space-y-2 text-sm">
                {order.refunds.map((r) => (
                  <li key={r.id}>
                    {formatNaira(r.amount)} · {r.status.toLowerCase()} · {dateFmt.format(r.createdAt)}
                    {r.reason && <span className="block text-xs text-muted">{r.reason}</span>}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {order.paidAt && order.total - refunded > 0 && (
            <Card title="Record a refund">
              <RefundForm orderNumber={order.orderNumber} remainingKobo={order.total - refunded} />
            </Card>
          )}

          {["DISPATCHED", "DELIVERED", "PROCESSING"].includes(order.status) && (
            <Card title="Tracking">
              <TrackingForm
                orderNumber={order.orderNumber}
                courierName={order.courierName ?? ""}
                trackingNumber={order.trackingNumber ?? ""}
                trackingUrl={order.trackingUrl ?? ""}
              />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
