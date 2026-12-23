import "server-only";
import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db";
import { zoneCovers } from "@/lib/delivery";
import { enqueueEmail, sendPendingEmails } from "@/lib/email/outbox";
import type { OrderEmailPayload } from "@/lib/email/templates";
import { alertOnLowStock } from "@/lib/inventory/low-stock";
import { getPaymentProvider } from "@/lib/payments";
import type { VerifiedPayment } from "@/lib/payments/types";
import { ownerAlertEmail } from "@/lib/settings";
import { site } from "@/lib/site";
import { generateOrderNumber, paymentReference } from "./order-number";

// Checkout, payment confirmation and reservation release (TRD §7.3–7.5).
// Rules: stock is reserved inside the checkout transaction; only a verified,
// amount-matching payment marks an order PAID; every transition is idempotent.

export const RESERVATION_MINUTES = 30;
/** Bank transfers take longer than a card: the customer has an hour to pay and send the reference. */
export const TRANSFER_PAY_MINUTES = 60;

export class CheckoutError extends Error {
  constructor(
    message: string,
    public code: "EMPTY_CART" | "OUT_OF_STOCK" | "UNAVAILABLE" | "INVALID_ZONE",
  ) {
    super(message);
  }
}

export type ShippingAddress = {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  lga?: string | null;
  landmark?: string | null;
};

export function formatAddress(a: ShippingAddress) {
  return [a.fullName, a.line1, a.line2, a.landmark, [a.city, a.lga === a.city ? null : a.lga, a.state].filter(Boolean).join(", "), a.phone].filter(Boolean).join(", ");
}

type LockedVariant = {
  id: string;
  sku: string;
  price: number;
  stockOnHand: number;
  stockReserved: number;
  isActive: boolean;
  archivedAt: Date | null;
  productStatus: string;
};

async function lockVariants(tx: Tx, ids: string[]) {
  if (ids.length === 0) return new Map<string, LockedVariant>();
  // Lock in a stable order to avoid deadlocks between concurrent checkouts.
  const rows = await tx.$queryRaw<LockedVariant[]>`
    SELECT v.id, v.sku, v.price, v."stockOnHand", v."stockReserved", v."isActive", v."archivedAt",
           p.status::text AS "productStatus"
    FROM "Variant" v JOIN "Product" p ON p.id = v."productId"
    WHERE v.id IN (${Prisma.join(ids)})
    ORDER BY v.id
    FOR UPDATE OF v`;
  return new Map(rows.map((r) => [r.id, r]));
}

/**
 * Creates a PENDING_PAYMENT order with stock reserved, then starts payment.
 * Returns the provider URL to send the customer to.
 */
export async function startCheckout(input: {
  customerId: string;
  email: string;
  customerName: string;
  phone: string;
  address: ShippingAddress;
  deliveryZoneId: string;
}) {
  await releaseExpiredHolds();
  // A customer's earlier unpaid attempts would otherwise keep holding stock.
  // A transfer they've already sent proof for is waiting on the owner, so it stays.
  const stale = await db.order.findMany({
    where: { customerId: input.customerId, status: "PENDING_PAYMENT", payments: { none: { submittedAt: { not: null } } } },
    select: { id: true },
  });
  const provider = getPaymentProvider();
  const holdMinutes = provider.name === "transfer" ? TRANSFER_PAY_MINUTES : RESERVATION_MINUTES;
  for (const o of stale) await reconcileOrder(o.id, { cancelIfUnpaid: true });

  const cart = await db.cart.findFirst({
    where: { customerId: input.customerId },
    include: {
      items: {
        orderBy: { createdAt: "asc" },
        include: {
          variant: {
            include: {
              product: { include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } } },
              optionValues: { include: { optionValue: { include: { option: true } } } },
            },
          },
        },
      },
    },
  });
  if (!cart || cart.items.length === 0) throw new CheckoutError("Your bag is empty.", "EMPTY_CART");

  const zone = await db.deliveryZone.findFirst({ where: { id: input.deliveryZoneId, isActive: true } });
  if (!zone || !zoneCovers(zone, input.address.state, input.address.lga)) {
    throw new CheckoutError("Please choose a delivery option for your state.", "INVALID_ZONE");
  }

  const order = await db.$transaction(
    async (tx) => {
      const locked = await lockVariants(tx, cart.items.map((i) => i.variantId));
      const lines = cart.items.map((item) => {
        const v = locked.get(item.variantId);
        if (!v || !v.isActive || v.archivedAt || v.productStatus !== "ACTIVE") {
          throw new CheckoutError(`${item.variant.product.name} is no longer available.`, "UNAVAILABLE");
        }
        if (v.stockOnHand - v.stockReserved < item.quantity) {
          throw new CheckoutError(`Not enough stock for ${item.variant.product.name}.`, "OUT_OF_STOCK");
        }
        const label = [...item.variant.optionValues]
          .sort((a, b) => a.optionValue.option.sortOrder - b.optionValue.option.sortOrder)
          .map((o) => o.optionValue.value)
          .join(" / ");
        return {
          variantId: v.id,
          productName: item.variant.product.name,
          variantLabel: label,
          sku: v.sku,
          imageUrl: item.variant.product.images[0]?.cloudinaryPublicId ?? null,
          unitPrice: v.price, // current price, never the client's
          quantity: item.quantity,
          lineTotal: v.price * item.quantity,
        };
      });

      for (const line of lines) {
        await tx.variant.update({
          where: { id: line.variantId },
          data: { stockReserved: { increment: line.quantity } },
        });
      }

      const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
      const total = subtotal + zone.fee;

      let orderNumber = generateOrderNumber();
      while (await tx.order.findUnique({ where: { orderNumber }, select: { id: true } })) {
        orderNumber = generateOrderNumber();
      }
      const reference = paymentReference(orderNumber);

      return tx.order.create({
        data: {
          orderNumber,
          customerId: input.customerId,
          email: input.email,
          phone: input.phone,
          subtotal,
          deliveryFee: zone.fee,
          total,
          shippingAddress: input.address,
          deliveryZoneId: zone.id,
          deliveryZoneSnapshot: { name: zone.name, fee: zone.fee, etaText: zone.etaText, isPickup: zone.isPickup },
          reservationExpiresAt: new Date(Date.now() + holdMinutes * 60_000),
          items: { create: lines },
          payments: { create: { provider: provider.name, reference, amount: total } },
          events: { create: { type: "created", toStatus: "PENDING_PAYMENT", note: `Stock reserved for ${holdMinutes} minutes` } },
        },
        include: { payments: true },
      });
    },
    { timeout: 15_000 },
  );

  const payment = order.payments[0];
  try {
    const { redirectUrl } = await provider.initialize({
      reference: payment.reference,
      amountKobo: order.total,
      email: input.email,
      callbackUrl: `${site.url}/checkout/confirmation/${payment.reference}`,
      metadata: { orderNumber: order.orderNumber, customerName: input.customerName },
    });
    return { orderNumber: order.orderNumber, reference: payment.reference, redirectUrl };
  } catch (err) {
    await releaseOrder(order.id, "Payment could not be started", "FAILED");
    throw err;
  }
}

let lastSweep = 0;

/**
 * Frees stock held by unpaid orders whose hold has run out, so a one-off piece
 * goes back on sale promptly. Vercel's free plan runs scheduled jobs only once
 * a day, so this also runs when someone views a product, adds to bag or checks
 * out; at most once a minute per server, and a single quick query when nothing
 * has expired.
 */
export async function releaseExpiredHolds() {
  if (Date.now() - lastSweep < 60_000) return;
  lastSweep = Date.now();
  try {
    const expired = await db.order.findMany({
      where: { status: "PENDING_PAYMENT", reservationExpiresAt: { lt: new Date() } },
      select: { id: true },
      take: 50,
    });
    for (const o of expired) await releaseOrder(o.id, "Reservation expired without payment", "ABANDONED");
  } catch (err) {
    console.error("releasing expired holds failed", err);
  }
}

/** Cancels a PENDING_PAYMENT order and returns its reserved stock. Idempotent. */
export async function releaseOrder(orderId: string, note: string, paymentStatus: "FAILED" | "ABANDONED") {
  await db.$transaction(async (tx) => {
    const [order] = await tx.$queryRaw<{ status: string }[]>`
      SELECT status::text FROM "Order" WHERE id = ${orderId} FOR UPDATE`;
    if (order?.status !== "PENDING_PAYMENT") return;

    const items = await tx.orderItem.findMany({ where: { orderId } });
    await lockVariants(tx, items.flatMap((i) => (i.variantId ? [i.variantId] : [])));
    for (const item of items) {
      if (!item.variantId) continue;
      await tx.variant.update({
        where: { id: item.variantId },
        data: { stockReserved: { decrement: item.quantity } },
      });
    }
    await tx.order.update({
      where: { id: orderId },
      data: {
        status: "CANCELLED",
        paymentStatus,
        cancelledAt: new Date(),
        events: { create: { type: "cancelled", fromStatus: "PENDING_PAYMENT", toStatus: "CANCELLED", note } },
      },
    });
    await tx.payment.updateMany({ where: { orderId, status: "PENDING" }, data: { status: paymentStatus } });
  });
  // Listings show the freed stock. Not allowed while a page is rendering; the
  // listing cache then catches up within minutes.
  try {
    revalidateTag("catalogue", "max");
  } catch {}
}

/**
 * Applies a server-verified payment result to its order (TRD §7.3, §7.5).
 * Safe to call repeatedly and from both the webhook and the confirmation page.
 */
export async function applyVerifiedPayment(verified: VerifiedPayment) {
  const payment = await db.payment.findUnique({ where: { reference: verified.reference } });
  if (!payment) return { outcome: "unknown_reference" as const };

  if (verified.status === "pending") return { outcome: "pending" as const };

  if (verified.status !== "success") {
    await releaseOrder(
      payment.orderId,
      `Payment ${verified.status}`,
      verified.status === "abandoned" ? "ABANDONED" : "FAILED",
    );
    return { outcome: verified.status };
  }

  let emailed = false;
  let sold: { variantId: string; quantity: number }[] = [];
  const ownerEmail = await ownerAlertEmail();
  const result = await db.$transaction(
    async (tx) => {
      const [order] = await tx.$queryRaw<{ id: string; status: string; total: number }[]>`
        SELECT id, status::text, total FROM "Order" WHERE id = ${payment.orderId} FOR UPDATE`;
      const current = await tx.payment.findUniqueOrThrow({ where: { id: payment.id } });
      if (current.status === "PAID") return "already_paid" as const;

      // Amount and currency must match the order exactly.
      if (verified.amountKobo !== order.total || verified.currency !== "NGN") {
        await tx.order.update({
          where: { id: order.id },
          data: {
            needsAttention: true,
            attentionReason: `Payment amount mismatch: received ${verified.amountKobo} ${verified.currency}, expected ${order.total} NGN`,
            events: { create: { type: "payment_mismatch", note: `Reference ${verified.reference}` } },
          },
        });
        await tx.payment.update({ where: { id: payment.id }, data: { providerPayload: verified.raw as object } });
        return "amount_mismatch" as const;
      }

      const items = await tx.orderItem.findMany({ where: { orderId: order.id } });
      const locked = await lockVariants(tx, items.flatMap((i) => (i.variantId ? [i.variantId] : [])));
      let attention: string | null = null;

      if (order.status === "PENDING_PAYMENT") {
        // Normal path: convert the reservation into a sale.
        for (const item of items) {
          if (!item.variantId) continue;
          await tx.variant.update({
            where: { id: item.variantId },
            data: { stockOnHand: { decrement: item.quantity }, stockReserved: { decrement: item.quantity } },
          });
        }
      } else if (order.status === "CANCELLED") {
        // Paid after the reservation expired: take stock again if it's still there.
        const enough = items.every((i) => {
          const v = i.variantId ? locked.get(i.variantId) : undefined;
          return v && v.stockOnHand - v.stockReserved >= i.quantity;
        });
        if (enough) {
          for (const item of items) {
            await tx.variant.update({
              where: { id: item.variantId! },
              data: { stockOnHand: { decrement: item.quantity } },
            });
          }
        } else {
          attention = "Paid after the reservation expired and some items are no longer in stock. Refund or arrange a restock.";
        }
      } else {
        return "already_paid" as const;
      }

      if (!attention) {
        sold = items.flatMap((i) => (i.variantId ? [{ variantId: i.variantId, quantity: i.quantity }] : []));
        await tx.inventoryAdjustment.createMany({
          data: items.flatMap((i) =>
            i.variantId ? [{ variantId: i.variantId, delta: -i.quantity, reason: "ORDER" as const, orderId: order.id }] : [],
          ),
        });
      }

      const updated = await tx.order.update({
        where: { id: order.id },
        data: {
          status: "PAID",
          paymentStatus: "PAID",
          paidAt: new Date(),
          cancelledAt: null,
          needsAttention: attention ? true : undefined,
          attentionReason: attention ?? undefined,
          events: {
            create: { type: "paid", fromStatus: order.status as "PENDING_PAYMENT" | "CANCELLED", toStatus: "PAID", note: `Verified ${verified.reference} (${verified.channel ?? "unknown"})` },
          },
        },
        include: { customer: true },
      });
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: "PAID", verifiedAt: new Date(), channel: verified.channel, providerPayload: verified.raw as object },
      });

      // Clear the purchased items from the customer's bag.
      await tx.cartItem.deleteMany({
        where: { cart: { customerId: updated.customerId }, variantId: { in: items.flatMap((i) => (i.variantId ? [i.variantId] : [])) } },
      });

      const address = updated.shippingAddress as ShippingAddress;
      const zone = updated.deliveryZoneSnapshot as { name: string };
      const payload: OrderEmailPayload = {
        orderNumber: updated.orderNumber,
        customerName: address.fullName,
        items: items.map((i) => ({ name: i.productName, variantLabel: i.variantLabel, quantity: i.quantity, lineTotal: i.lineTotal })),
        subtotal: updated.subtotal,
        deliveryFee: updated.deliveryFee,
        total: updated.total,
        deliveryName: zone.name,
        address: formatAddress(address),
        needsAttention: attention,
      };
      await enqueueEmail(tx, updated.email, "order-confirmation", payload);
      if (ownerEmail) await enqueueEmail(tx, ownerEmail, "owner-new-order", payload);
      emailed = true;
      return attention ? ("paid_needs_attention" as const) : ("paid" as const);
    },
    { timeout: 15_000 },
  );

  if (result === "paid" || result === "paid_needs_attention") {
    revalidateTag("catalogue", "max");
  }
  // Best effort: an alert problem must never affect a payment already recorded.
  if (sold.length && (await alertOnLowStock(sold).catch((err) => (console.error("low-stock alert failed", err), false)))) emailed = true;
  if (emailed) after(() => sendPendingEmails());
  return { outcome: result };
}

/**
 * Asks the payment provider about an unpaid order and applies the answer. An
 * order is cancelled and its stock released once its hold expires, when it's
 * replaced by a new checkout (cancelIfUnpaid), or when the provider reports it
 * abandoned after the customer came back (returned). Bank transfers always
 * answer "pending", so only the hold expiring (or the owner) settles them.
 */
export async function reconcileOrder(orderId: string, opts: { cancelIfUnpaid?: boolean; returned?: boolean } = {}) {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { payments: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  if (!order || order.status !== "PENDING_PAYMENT" || !order.payments[0]) return;

  const verified = await getPaymentProvider().verify(order.payments[0].reference);
  const expired = order.reservationExpiresAt < new Date();
  const settle = opts.cancelIfUnpaid || expired;
  if (verified.status === "success" || verified.status === "failed" || (verified.status === "abandoned" && (settle || opts.returned))) {
    await applyVerifiedPayment(verified);
  } else if (settle) {
    await releaseOrder(order.id, expired ? "Reservation expired without payment" : "Replaced by a new checkout", "ABANDONED");
  }
}

/**
 * Checks unpaid orders with the payment provider, for when the webhook is
 * missing or late (e.g. bank transfers, where the customer may never come
 * back to the confirmation page). Safe to call on page views; never throws.
 */
export async function reconcilePendingOrders(where: Prisma.OrderWhereInput = {}, limit = 10) {
  try {
    const pending = await db.order.findMany({
      where: { ...where, status: "PENDING_PAYMENT", createdAt: { lt: new Date(Date.now() - 20_000) } },
      orderBy: { createdAt: "desc" },
      select: { id: true },
      take: limit,
    });
    for (const o of pending) {
      try {
        await reconcileOrder(o.id);
      } catch (err) {
        console.error("reconcile failed", o.id, err);
      }
    }
  } catch (err) {
    console.error("reconcile pending failed", err);
  }
}
