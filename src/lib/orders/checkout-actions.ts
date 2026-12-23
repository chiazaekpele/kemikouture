"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireCustomer } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { isValidLga } from "@/lib/delivery";
import { NIGERIAN_STATES } from "@/lib/nigeria";
import { rateLimit } from "@/lib/rate-limit";
import { CheckoutError, startCheckout, type ShippingAddress } from "./service";

const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()-]{10,20}$/, "Enter a valid phone number");

const schema = z.object({
  addressId: z.string().max(64).optional(),
  fullName: z.string().trim().min(2, "Enter your full name").max(120),
  phone,
  line1: z.string().trim().min(3, "Enter your street address").max(200),
  line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2, "Enter your city or town").max(80),
  state: z.enum(NIGERIAN_STATES, { error: "Choose your state" }),
  lga: z.string().trim().max(80).optional(),
  landmark: z.string().trim().max(200).optional(),
  deliveryZoneId: z.string().min(1, "Choose a delivery option").max(64),
  saveAddress: z.literal("on").optional(),
}).refine((d) => isValidLga(d.state, d.lga), { message: "Choose your local government area", path: ["lga"] });

export type CheckoutState = { error?: string; fieldErrors?: Partial<Record<string, string>> };

export async function placeOrder(_prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  const { user, customer } = await requireCustomer("/checkout");
  if (!(await rateLimit(`checkout:${customer.id}`, 10, 600))) {
    return { error: "Too many checkout attempts. Please wait a few minutes and try again." };
  }

  const raw = Object.fromEntries(
    [...formData.entries()].map(([k, v]) => [k, typeof v === "string" && v.trim() === "" ? undefined : v]),
  );
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { error: "Please check the highlighted fields.", fieldErrors };
  }
  const d = parsed.data;
  const address: ShippingAddress = {
    fullName: d.fullName,
    phone: d.phone,
    line1: d.line1,
    line2: d.line2 ?? null,
    city: d.city,
    state: d.state,
    lga: d.lga ?? null,
    landmark: d.landmark ?? null,
  };

  // A saved address without an LGA gets the one chosen now.
  if (d.addressId && address.lga) {
    await db.address.updateMany({ where: { id: d.addressId, customerId: customer.id, lga: null }, data: { lga: address.lga } });
  }
  if (!d.addressId && d.saveAddress) {
    const hasDefault = await db.address.count({ where: { customerId: customer.id, isDefault: true } });
    await db.address.create({ data: { customerId: customer.id, ...address, isDefault: hasDefault === 0 } });
  }
  if (!customer.phone) await db.customer.update({ where: { id: customer.id }, data: { phone: d.phone } });

  let redirectUrl: string;
  try {
    ({ redirectUrl } = await startCheckout({
      customerId: customer.id,
      email: user.email,
      customerName: d.fullName,
      phone: d.phone,
      address,
      deliveryZoneId: d.deliveryZoneId,
    }));
  } catch (err) {
    if (err instanceof CheckoutError) {
      if (err.code === "EMPTY_CART" || err.code === "OUT_OF_STOCK" || err.code === "UNAVAILABLE") {
        return { error: `${err.message} Please review your bag.` };
      }
      return { error: err.message, fieldErrors: { deliveryZoneId: err.message } };
    }
    console.error("checkout failed", err);
    return { error: "We couldn’t start your payment. Please try again." };
  }
  redirect(redirectUrl);
}
