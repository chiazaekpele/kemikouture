import "server-only";
import { db } from "@/lib/db";
import { formatNaira } from "@/lib/money";
import { site } from "@/lib/site";
import { applyVerifiedPayment, formatAddress, releaseOrder, type ShippingAddress } from "./service";

// Bank transfer orders (lib/payments/transfer.ts). The customer sends the
// transfer reference and receipt; the order then waits for the owner, who
// confirms it (paid) or rejects it (cancelled, stock returned).

/** How long a submitted transfer keeps its stock while the owner checks it. */
const AWAITING_OWNER_DAYS = 14;

export class TransferError extends Error {}

export async function submitTransfer(input: { customerId: string; reference: string; payerReference: string; receiptImageId: string | null }) {
  const payment = await db.payment.findUnique({ where: { reference: input.reference }, include: { order: true } });
  if (!payment || payment.order.customerId !== input.customerId || payment.provider !== "transfer") {
    throw new TransferError("Order not found.");
  }
  if (payment.submittedAt) return;
  if (payment.order.status !== "PENDING_PAYMENT") {
    throw new TransferError("This order is no longer waiting for payment. If you already paid, message us on WhatsApp with your order number.");
  }
  const used = await db.payment.findFirst({
    where: { payerReference: input.payerReference, NOT: { id: payment.id } },
    select: { id: true },
  });
  if (used) throw new TransferError("This transfer reference has already been used for another order.");

  await db.$transaction([
    db.payment.update({
      where: { id: payment.id },
      data: { payerReference: input.payerReference, receiptImageId: input.receiptImageId, submittedAt: new Date() },
    }),
    db.order.update({
      where: { id: payment.orderId },
      data: {
        reservationExpiresAt: new Date(Date.now() + AWAITING_OWNER_DAYS * 86_400_000),
        needsAttention: true,
        attentionReason: `Bank transfer to confirm: reference ${input.payerReference}`,
        events: { create: { type: "transfer_submitted", note: `Reference ${input.payerReference}${input.receiptImageId ? ", receipt attached" : ""}` } },
      },
    }),
  ]);
}

/** Owner saw the money arrive: the order becomes PAID and the customer gets their receipt email. */
export async function confirmTransfer(orderNumber: string, actorUserId: string) {
  const order = await db.order.findUnique({
    where: { orderNumber },
    include: { payments: { where: { provider: "transfer" }, orderBy: { createdAt: "desc" }, take: 1 } },
  });
  const payment = order?.payments[0];
  if (!order || !payment) throw new TransferError("No bank transfer on this order.");
  const result = await applyVerifiedPayment({
    reference: payment.reference,
    status: "success",
    amountKobo: order.total,
    currency: "NGN",
    channel: "bank_transfer",
    raw: { confirmedBy: actorUserId, payerReference: payment.payerReference },
  });
  if (result.outcome === "paid") {
    await db.order.update({ where: { id: order.id }, data: { needsAttention: false, attentionReason: null } });
  }
  return result.outcome;
}

/** Owner found no payment: the order is cancelled and its stock goes back on sale. */
export async function rejectTransfer(orderNumber: string, actorUserId: string, note: string) {
  const order = await db.order.findUnique({ where: { orderNumber }, select: { id: true } });
  if (!order) throw new TransferError("Order not found.");
  await releaseOrder(order.id, `Transfer not received${note ? `: ${note}` : ""}`, "FAILED");
  await db.order.update({
    where: { id: order.id },
    data: { needsAttention: false, attentionReason: null, events: { create: { type: "transfer_rejected", note: note || null, actorUserId } } },
  });
}

/** The WhatsApp message a customer sends the owner after paying, with everything she needs to check and fill the order. */
export function transferWhatsAppText(order: {
  orderNumber: string;
  email: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  shippingAddress: unknown;
  deliveryZoneSnapshot: unknown;
  items: { productName: string; variantLabel: string; quantity: number; lineTotal: number }[];
  payment: { payerReference: string | null; receiptImageId: string | null };
}) {
  const address = order.shippingAddress as ShippingAddress;
  const zone = order.deliveryZoneSnapshot as { name: string };
  const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const receipt = order.payment.receiptImageId && cloud ? `https://res.cloudinary.com/${cloud}/image/upload/${order.payment.receiptImageId}` : null;
  return [
    `Hi ${site.name}! My name is ${address.fullName} and I’ve just paid for my order.`,
    "",
    `*Order ${order.orderNumber}*`,
    ...order.items.map((i) => `• ${i.productName}${i.variantLabel ? ` (${i.variantLabel})` : ""} × ${i.quantity}: ${formatNaira(i.lineTotal)}`),
    "",
    `Subtotal: ${formatNaira(order.subtotal)}`,
    `Delivery (${zone.name}): ${order.deliveryFee === 0 ? "Free" : formatNaira(order.deliveryFee)}`,
    `*Total paid: ${formatNaira(order.total)}*`,
    "",
    "*Payment*",
    order.payment.payerReference ? `Transfer reference: ${order.payment.payerReference}` : null,
    receipt ? `Receipt: ${receipt}` : "I’ll attach my receipt screenshot here.",
    "",
    "*Delivery*",
    `Name: ${address.fullName}`,
    `Phone: ${address.phone}`,
    `Email: ${order.email}`,
    `Address: ${formatAddress(address)}`,
  ]
    .filter((l) => l !== null)
    .join("\n");
}
