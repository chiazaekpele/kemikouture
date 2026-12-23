import "server-only";
import { after } from "next/server";
import { revalidateTag } from "next/cache";
import { db } from "@/lib/db";
import { enqueueEmail, sendPendingEmails } from "@/lib/email/outbox";
import { getPaymentProvider } from "@/lib/payments";
import type { ShippingAddress } from "./service";

// Refunds (PRD AD-6, TRD §7.6). The provider call happens outside the DB
// transaction; the Refund row records PENDING first so nothing is lost if the
// call fails midway.

export class RefundError extends Error {}

export async function issueRefund(input: { orderId: string; amountKobo: number; reason: string; restock: boolean; actorUserId: string }) {
  const order = await db.order.findUniqueOrThrow({
    where: { id: input.orderId },
    include: { payments: { where: { status: { in: ["PAID", "PARTIALLY_REFUNDED"] } }, orderBy: { createdAt: "desc" }, take: 1 }, refunds: true, items: true },
  });
  const payment = order.payments[0];
  if (!payment) throw new RefundError("This order has no completed payment to refund.");
  const refunded = order.refunds.filter((r) => r.status !== "FAILED").reduce((s, r) => s + r.amount, 0);
  const remaining = order.total - refunded;
  if (input.amountKobo <= 0 || input.amountKobo > remaining) {
    throw new RefundError(`Refund must be between ₦1 and the ₦${(remaining / 100).toLocaleString("en-NG")} still refundable.`);
  }

  const refund = await db.refund.create({
    data: { orderId: order.id, paymentId: payment.id, amount: input.amountKobo, reason: input.reason, createdByUserId: input.actorUserId },
  });

  let result;
  try {
    result = await getPaymentProvider().refund({
      reference: payment.reference,
      amountKobo: input.amountKobo === order.total ? undefined : input.amountKobo,
      reason: input.reason,
    });
  } catch (err) {
    await db.refund.update({ where: { id: refund.id }, data: { status: "FAILED" } });
    throw new RefundError(`The payment provider rejected the refund: ${String(err).slice(0, 200)}`);
  }

  const fully = refunded + input.amountKobo >= order.total;
  await db.$transaction(async (tx) => {
    await tx.refund.update({
      where: { id: refund.id },
      data: { providerReference: result.providerReference, status: result.status === "succeeded" ? "SUCCEEDED" : result.status === "failed" ? "FAILED" : "PENDING" },
    });
    if (result.status === "failed") return;
    await tx.order.update({
      where: { id: order.id },
      data: {
        paymentStatus: fully ? "REFUNDED" : "PARTIALLY_REFUNDED",
        events: { create: { type: "refund", note: `₦${(input.amountKobo / 100).toLocaleString("en-NG")}: ${input.reason}${result.status === "pending" ? " (processing)" : ""}`, actorUserId: input.actorUserId } },
      },
    });
    await tx.payment.update({ where: { id: payment.id }, data: { status: fully ? "REFUNDED" : "PARTIALLY_REFUNDED" } });
    if (input.restock) {
      for (const item of order.items) {
        if (!item.variantId) continue;
        await tx.variant.update({ where: { id: item.variantId }, data: { stockOnHand: { increment: item.quantity } } });
        await tx.inventoryAdjustment.create({ data: { variantId: item.variantId, delta: item.quantity, reason: "RETURN", orderId: order.id, actorUserId: input.actorUserId, note: "Restocked with refund" } });
      }
    }
    const address = order.shippingAddress as ShippingAddress & { redacted?: boolean };
    if (!address.redacted) {
      await enqueueEmail(tx, order.email, "refund-issued", {
        orderNumber: order.orderNumber,
        customerName: address.fullName,
        items: [],
        subtotal: order.subtotal,
        deliveryFee: order.deliveryFee,
        total: order.total,
        deliveryName: "",
        address: "",
        refundAmount: input.amountKobo,
      });
    }
  });
  if (result.status === "failed") throw new RefundError("The payment provider reported the refund as failed.");
  if (input.restock) revalidateTag("catalogue", "max");
  after(() => sendPendingEmails());
  return { status: result.status };
}

/** Applies a refund webhook from a payment provider that sends one (refund.processed / refund.failed). */
export async function applyRefundEvent(providerReference: string, outcome: "succeeded" | "failed") {
  const refund = await db.refund.findFirst({ where: { providerReference } });
  if (!refund || refund.status !== "PENDING") return;
  await db.refund.update({ where: { id: refund.id }, data: { status: outcome === "succeeded" ? "SUCCEEDED" : "FAILED" } });
  if (outcome === "failed") {
    await db.order.update({
      where: { id: refund.orderId },
      data: { needsAttention: true, attentionReason: "A refund failed at the payment provider. Check and retry.", events: { create: { type: "refund_failed", note: providerReference } } },
    });
  }
}
