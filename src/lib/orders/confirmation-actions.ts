"use server";

import { z } from "zod";
import { requireCustomer } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { reconcileOrder } from "./service";

/** Polled by the confirmation page while a payment is still being confirmed. */
export async function checkPaymentStatus(reference: string) {
  const ref = z.string().min(1).max(80).parse(reference);
  const { customer } = await requireCustomer();
  const payment = await db.payment.findUnique({
    where: { reference: ref },
    select: { order: { select: { id: true, customerId: true, status: true } } },
  });
  if (!payment || payment.order.customerId !== customer.id) return { status: "NOT_FOUND" as const };
  if (payment.order.status === "PENDING_PAYMENT") {
    // Webhook may be late: ask the provider directly (TRD §7.3).
    await reconcileOrder(payment.order.id, { returned: true });
    const fresh = await db.order.findUnique({ where: { id: payment.order.id }, select: { status: true } });
    return { status: fresh!.status };
  }
  return { status: payment.order.status };
}
