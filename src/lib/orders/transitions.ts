import "server-only";
import { revalidateTag } from "next/cache";
import { after } from "next/server";
import type { OrderStatus } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { enqueueEmail, sendPendingEmails } from "@/lib/email/outbox";
import type { OrderEmailPayload } from "@/lib/email/templates";
import { formatAddress, type ShippingAddress } from "./service";

// Staff-driven order status changes (TRD §10). One function, one transaction,
// so the allowed transitions and their side effects live in one place.

const ALLOWED: Partial<Record<OrderStatus, OrderStatus[]>> = {
  PAID: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["DISPATCHED", "CANCELLED"],
  DISPATCHED: ["DELIVERED", "CANCELLED"],
};

export function allowedTransitions(status: OrderStatus): OrderStatus[] {
  return ALLOWED[status] ?? [];
}

export class TransitionError extends Error {}

export async function transitionOrder(input: {
  orderId: string;
  to: OrderStatus;
  actorUserId: string;
  note?: string;
  courierName?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  restock?: boolean; // on cancel: return items to stock
}) {
  let emailed = false;
  let restocked = false;
  await db.$transaction(async (tx) => {
    const [row] = await tx.$queryRaw<{ status: OrderStatus }[]>`
      SELECT status FROM "Order" WHERE id = ${input.orderId} FOR UPDATE`;
    if (!row) throw new TransitionError("Order not found");
    if (!allowedTransitions(row.status).includes(input.to)) {
      throw new TransitionError(`Can’t move an order from ${row.status} to ${input.to}`);
    }

    const now = new Date();
    const order = await tx.order.update({
      where: { id: input.orderId },
      data: {
        status: input.to,
        ...(input.to === "DISPATCHED" && {
          dispatchedAt: now,
          courierName: input.courierName || null,
          trackingNumber: input.trackingNumber || null,
          trackingUrl: input.trackingUrl || null,
        }),
        ...(input.to === "DELIVERED" && { deliveredAt: now }),
        ...(input.to === "CANCELLED" && { cancelledAt: now }),
        events: {
          create: {
            type: "status",
            fromStatus: row.status,
            toStatus: input.to,
            note: input.note || null,
            actorUserId: input.actorUserId,
          },
        },
      },
      include: { items: true },
    });

    if (input.to === "CANCELLED" && input.restock) {
      for (const item of order.items) {
        if (!item.variantId) continue;
        await tx.variant.update({ where: { id: item.variantId }, data: { stockOnHand: { increment: item.quantity } } });
        await tx.inventoryAdjustment.create({
          data: { variantId: item.variantId, delta: item.quantity, reason: "ORDER_CANCELLED", orderId: order.id, actorUserId: input.actorUserId },
        });
      }
      restocked = true;
    }

    const address = order.shippingAddress as ShippingAddress & { redacted?: boolean };
    if ((input.to === "PROCESSING" || input.to === "DISPATCHED" || input.to === "DELIVERED") && !address.redacted) {
      const payload: OrderEmailPayload = {
        orderNumber: order.orderNumber,
        customerName: address.fullName,
        items: order.items.map((i) => ({ name: i.productName, variantLabel: i.variantLabel, quantity: i.quantity, lineTotal: i.lineTotal })),
        subtotal: order.subtotal,
        deliveryFee: order.deliveryFee,
        total: order.total,
        deliveryName: (order.deliveryZoneSnapshot as { name: string }).name,
        address: formatAddress(address),
        courierName: order.courierName,
        trackingNumber: order.trackingNumber,
        trackingUrl: order.trackingUrl,
      };
      const template = input.to === "PROCESSING" ? "order-confirmed" : input.to === "DISPATCHED" ? "order-dispatched" : "order-delivered";
      await enqueueEmail(tx, order.email, template, payload);
      emailed = true;
    }
  });

  if (restocked) revalidateTag("catalogue", "max");
  if (emailed) after(() => sendPendingEmails());
}

export async function addOrderNote(orderId: string, note: string, actorUserId: string) {
  await db.orderEvent.create({ data: { orderId, type: "note", note, actorUserId } });
}

export async function updateTracking(orderId: string, actorUserId: string, data: { courierName?: string; trackingNumber?: string; trackingUrl?: string }) {
  await db.order.update({
    where: { id: orderId },
    data: {
      courierName: data.courierName || null,
      trackingNumber: data.trackingNumber || null,
      trackingUrl: data.trackingUrl || null,
      events: { create: { type: "tracking", note: [data.courierName, data.trackingNumber].filter(Boolean).join(" · ") || "Tracking cleared", actorUserId } },
    },
  });
}
