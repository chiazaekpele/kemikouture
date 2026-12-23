"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { OrderStatus } from "@/generated/prisma/enums";
import { requireOwner } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { issueRefund, RefundError } from "@/lib/orders/refunds";
import { addOrderNote, TransitionError, transitionOrder, updateTracking } from "@/lib/orders/transitions";
import { confirmTransfer, rejectTransfer, TransferError } from "@/lib/orders/transfer";

export type ActionState = { ok?: boolean; error?: string };

const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => v || undefined);
const url = z.string().trim().max(300).optional().transform((v) => v || undefined)
  .refine((v) => !v || v.startsWith("https://"), "Tracking link must start with https://");

async function orderIdFor(orderNumber: string) {
  const order = await db.order.findUnique({ where: { orderNumber }, select: { id: true } });
  if (!order) throw new Error("Order not found");
  return order.id;
}

export async function changeStatus(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user } = await requireOwner();
  const parsed = z
    .object({
      orderNumber: z.string().min(1).max(40),
      to: z.enum(OrderStatus),
      note: opt(500),
      courierName: opt(80),
      trackingNumber: opt(80),
      trackingUrl: url,
      restock: z.literal("on").optional(),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  try {
    await transitionOrder({
      orderId: await orderIdFor(d.orderNumber),
      to: d.to,
      actorUserId: user.id,
      note: d.note,
      courierName: d.courierName,
      trackingNumber: d.trackingNumber,
      trackingUrl: d.trackingUrl,
      restock: Boolean(d.restock),
    });
  } catch (err) {
    if (err instanceof TransitionError) return { error: err.message };
    throw err;
  }
  revalidatePath(`/admin/orders/${d.orderNumber}`);
  revalidatePath("/admin/orders");
  return { ok: true };
}

export async function saveTracking(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user } = await requireOwner();
  const parsed = z
    .object({ orderNumber: z.string().min(1).max(40), courierName: opt(80), trackingNumber: opt(80), trackingUrl: url })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { orderNumber, ...data } = parsed.data;
  await updateTracking(await orderIdFor(orderNumber), user.id, data);
  revalidatePath(`/admin/orders/${orderNumber}`);
  return { ok: true };
}

export async function saveNote(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user } = await requireOwner();
  const parsed = z.object({ orderNumber: z.string().min(1).max(40), note: z.string().trim().min(1, "Write a note").max(1000) }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await addOrderNote(await orderIdFor(parsed.data.orderNumber), parsed.data.note, user.id);
  revalidatePath(`/admin/orders/${parsed.data.orderNumber}`);
  return { ok: true };
}

export async function resolveAttention(orderNumber: string) {
  const { user } = await requireOwner();
  const number = z.string().min(1).max(40).parse(orderNumber);
  await db.order.update({
    where: { orderNumber: number },
    data: { needsAttention: false, events: { create: { type: "attention_resolved", actorUserId: user.id } } },
  });
  revalidatePath(`/admin/orders/${number}`);
  revalidatePath("/admin");
}

export async function refundOrder(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user } = await requireOwner();
  const parsed = z
    .object({
      orderNumber: z.string().min(1).max(40),
      amount: z.coerce.number({ error: "Enter an amount" }).positive("Enter an amount above ₦0").max(100_000_000),
      reason: z.string().trim().min(3, "Give a reason").max(300),
      restock: z.literal("on").optional(),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  try {
    await issueRefund({
      orderId: await orderIdFor(d.orderNumber),
      amountKobo: Math.round(d.amount * 100),
      reason: d.reason,
      restock: Boolean(d.restock),
      actorUserId: user.id,
    });
    revalidatePath(`/admin/orders/${d.orderNumber}`);
    return { ok: true };
  } catch (err) {
    if (err instanceof RefundError) return { error: err.message };
    throw err;
  }
}

export async function confirmTransferPayment(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user } = await requireOwner();
  const orderNumber = z.string().min(1).max(40).parse(formData.get("orderNumber"));
  try {
    const outcome = await confirmTransfer(orderNumber, user.id);
    if (outcome === "amount_mismatch") return { error: "The order total doesn’t match. Check the order before confirming." };
  } catch (err) {
    if (err instanceof TransferError) return { error: err.message };
    throw err;
  }
  revalidatePath(`/admin/orders/${orderNumber}`);
  revalidatePath("/admin/orders");
  revalidatePath("/admin");
  return { ok: true };
}

export async function rejectTransferPayment(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user } = await requireOwner();
  const parsed = z.object({ orderNumber: z.string().min(1).max(40), note: opt(300) }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    await rejectTransfer(parsed.data.orderNumber, user.id, parsed.data.note ?? "");
  } catch (err) {
    if (err instanceof TransferError) return { error: err.message };
    throw err;
  }
  revalidatePath(`/admin/orders/${parsed.data.orderNumber}`);
  revalidatePath("/admin/orders");
  revalidatePath("/admin");
  return { ok: true };
}
