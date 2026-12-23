"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { releaseExpiredHolds } from "@/lib/orders/service";
import { acknowledgePrices, addItem, setQuantity, type CartActionResult } from "./cart";

const id = z.string().min(1).max(64);

export async function addToCart(variantId: string): Promise<CartActionResult> {
  const parsed = id.safeParse(variantId);
  if (!parsed.success) return { ok: false, error: "Please choose an option." };
  await releaseExpiredHolds();
  const result = await addItem(parsed.data, 1);
  if (result.ok) revalidatePath("/cart");
  return result;
}

export async function updateCartQuantity(itemId: string, quantity: number): Promise<CartActionResult> {
  const parsed = z.object({ itemId: id, quantity: z.number().int().min(0).max(10) }).safeParse({ itemId, quantity });
  if (!parsed.success) return { ok: false, error: "Invalid quantity." };
  const result = await setQuantity(parsed.data.itemId, parsed.data.quantity);
  revalidatePath("/cart");
  return result;
}

export async function acceptPriceChanges() {
  await acknowledgePrices();
  revalidatePath("/cart");
}
