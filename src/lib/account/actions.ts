"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { deleteAuthUser } from "@/lib/auth/admin";
import { auth } from "@/lib/auth/server";
import { getCustomerUser, requireCustomer } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { isValidLga } from "@/lib/delivery";
import { NIGERIA_LGAS, NIGERIAN_STATES } from "@/lib/nigeria";

export type FormState = { ok?: boolean; error?: string; fieldErrors?: Partial<Record<string, string>> };

function fieldErrors(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0])] ??= issue.message;
  return out;
}

function formObject(formData: FormData) {
  return Object.fromEntries(
    [...formData.entries()].map(([k, v]) => [k, typeof v === "string" && v.trim() === "" ? undefined : v]),
  );
}

// ─── Saved items (PRD A-4, P-8) ─────────────────────────────────────────────

export async function toggleSaved(productId: string): Promise<{ saved: boolean } | { signIn: true }> {
  const id = z.string().min(1).max(64).parse(productId);
  const user = await getCustomerUser();
  if (!user) return { signIn: true };
  const { customer } = await requireCustomer();
  const existing = await db.wishlistItem.findUnique({
    where: { customerId_productId: { customerId: customer.id, productId: id } },
  });
  if (existing) {
    await db.wishlistItem.delete({ where: { customerId_productId: { customerId: customer.id, productId: id } } });
  } else {
    const product = await db.product.findFirst({ where: { id, status: "ACTIVE" }, select: { id: true } });
    if (!product) return { saved: false };
    await db.wishlistItem.create({ data: { customerId: customer.id, productId: id } });
  }
  revalidatePath("/wishlist");
  return { saved: !existing };
}

/** Used after sign-in to complete a save the shopper started while signed out. */
export async function ensureSaved(productId: string) {
  const id = z.string().min(1).max(64).parse(productId);
  const { customer } = await requireCustomer();
  const product = await db.product.findFirst({ where: { id, status: "ACTIVE" }, select: { id: true } });
  if (!product) return { saved: false };
  await db.wishlistItem.upsert({
    where: { customerId_productId: { customerId: customer.id, productId: id } },
    create: { customerId: customer.id, productId: id },
    update: {},
  });
  revalidatePath("/wishlist");
  return { saved: true };
}

// ─── Addresses (PRD A-3) ────────────────────────────────────────────────────

const addressSchema = z.object({
  id: z.string().max(64).optional(),
  label: z.string().trim().max(40).optional(),
  fullName: z.string().trim().min(2, "Enter the recipient’s name").max(120),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{10,20}$/, "Enter a valid phone number"),
  line1: z.string().trim().min(3, "Enter the street address").max(200),
  line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2, "Enter the city or town").max(80),
  state: z.enum(NIGERIAN_STATES, { error: "Choose a state" }),
  lga: z.string().trim().max(80).optional(),
  landmark: z.string().trim().max(200).optional(),
  isDefault: z.literal("on").optional(),
}).refine((d) => isValidLga(d.state, d.lga), { message: "Choose the local government area", path: ["lga"] });

export async function saveAddress(_prev: FormState, formData: FormData): Promise<FormState> {
  const { customer } = await requireCustomer("/account/profile");
  const parsed = addressSchema.safeParse(formObject(formData));
  if (!parsed.success) return { error: "Please check the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  const { id, isDefault, ...data } = parsed.data;
  const values = { ...data, label: data.label ?? null, line2: data.line2 ?? null, landmark: data.landmark ?? null, lga: data.lga ?? null };

  await db.$transaction(async (tx) => {
    const count = await tx.address.count({ where: { customerId: customer.id } });
    const makeDefault = Boolean(isDefault) || count === 0;
    if (makeDefault) {
      await tx.address.updateMany({ where: { customerId: customer.id, isDefault: true }, data: { isDefault: false } });
    }
    if (id) {
      // updateMany scopes the write to this customer's own address.
      const { count: updated } = await tx.address.updateMany({
        where: { id, customerId: customer.id },
        data: { ...values, ...(makeDefault ? { isDefault: true } : {}) },
      });
      if (updated === 0) throw new Error("Address not found");
    } else {
      await tx.address.create({ data: { ...values, customerId: customer.id, isDefault: makeDefault } });
    }
  });
  revalidatePath("/account/profile");
  return { ok: true };
}

export async function deleteAddress(addressId: string) {
  const { customer } = await requireCustomer("/account/profile");
  const id = z.string().min(1).max(64).parse(addressId);
  await db.$transaction(async (tx) => {
    const address = await tx.address.findFirst({ where: { id, customerId: customer.id } });
    if (!address) return;
    await tx.address.delete({ where: { id } });
    if (address.isDefault) {
      const next = await tx.address.findFirst({ where: { customerId: customer.id }, orderBy: { updatedAt: "desc" } });
      if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
    }
  });
  revalidatePath("/account/profile");
}

export async function setDefaultAddress(addressId: string) {
  const { customer } = await requireCustomer("/account/profile");
  const id = z.string().min(1).max(64).parse(addressId);
  await db.$transaction(async (tx) => {
    const address = await tx.address.findFirst({ where: { id, customerId: customer.id }, select: { id: true } });
    if (!address) return;
    await tx.address.updateMany({ where: { customerId: customer.id, isDefault: true }, data: { isDefault: false } });
    await tx.address.update({ where: { id }, data: { isDefault: true } });
  });
  revalidatePath("/account/profile");
}

// ─── Profile (PRD A-3) ──────────────────────────────────────────────────────

const profileSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your name").max(120),
    phone: z.string().trim().regex(/^\+?[0-9 ()-]{10,20}$/, "Enter a valid phone number"),
    state: z.enum(NIGERIAN_STATES, { error: "Choose your state" }),
    lga: z.string().trim().max(80),
    marketingConsent: z.literal("on").optional(),
  })
  .refine((d) => NIGERIA_LGAS[d.state].includes(d.lga), { message: "Choose your local government area", path: ["lga"] });

export async function updateProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, customer } = await requireCustomer("/account/profile");
  const parsed = profileSchema.safeParse(formObject(formData));
  if (!parsed.success) return { error: "Please check the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  const { name, phone, state, lga, marketingConsent } = parsed.data;

  if (name !== user.name) {
    const { error } = await auth.updateUser({ name });
    if (error) return { error: "We couldn’t update your name. Please try again." };
  }
  const consent = Boolean(marketingConsent);
  await db.customer.update({
    where: { id: customer.id },
    data: {
      fullName: name,
      phone,
      state,
      lga,
      marketingConsent: consent,
      // Timestamp consent when it is given (NDPA, TRD §12.1).
      marketingConsentAt: consent && !customer.marketingConsent ? new Date() : consent ? undefined : null,
    },
  });
  revalidatePath("/account", "layout");
  return { ok: true };
}

// ─── Account deletion (PRD A-8, TRD §12.1) ──────────────────────────────────

export async function deleteAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, customer } = await requireCustomer("/account/profile");
  if (String(formData.get("confirm") ?? "").trim().toUpperCase() !== "DELETE") {
    return { error: "Type DELETE to confirm.", fieldErrors: { confirm: "Type DELETE to confirm." } };
  }
  const open = await db.order.count({
    where: { customerId: customer.id, status: { in: ["PENDING_PAYMENT", "PAID", "PROCESSING", "DISPATCHED"] } },
  });
  if (open > 0) {
    return { error: "You have an order in progress. You can delete your account once it has been delivered." };
  }

  const redacted = `deleted-${customer.id}@redacted.invalid`;
  await db.$transaction(async (tx) => {
    // Orders are kept for accounting with personal details removed.
    const orders = await tx.order.findMany({ where: { customerId: customer.id }, select: { id: true, shippingAddress: true } });
    for (const o of orders) {
      const state = (o.shippingAddress as { state?: string } | null)?.state ?? null;
      await tx.order.update({
        where: { id: o.id },
        data: { email: redacted, phone: "", shippingAddress: { state, redacted: true } },
      });
    }
    await tx.address.deleteMany({ where: { customerId: customer.id } });
    await tx.wishlistItem.deleteMany({ where: { customerId: customer.id } });
    await tx.cart.deleteMany({ where: { customerId: customer.id } });
    await tx.customer.update({
      where: { id: customer.id },
      data: {
        authUserId: `deleted:${customer.id}`,
        fullName: "Deleted customer",
        email: redacted,
        phone: "",
        state: "",
        lga: "",
        marketingConsent: false,
        marketingConsentAt: null,
      },
    });
  });

  await auth.signOut();
  const result = await deleteAuthUser(user.id);
  if (!result.ok) {
    // App data is already removed; the sign-in record must be removed by hand:
    //   neon neon-auth user delete <id>
    console.error(`[account-deletion] auth user ${user.id} not deleted: ${result.reason}`);
  }
  redirect("/?account=deleted");
}
