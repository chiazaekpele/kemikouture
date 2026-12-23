import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { ensureCustomer, getCustomerUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

// Bag storage (TRD §7.1). Signed-out visitors get a cart keyed by an HTTP-only
// cookie; once signed in, that cart merges into the customer's cart.
// Every read recomputes price and availability from current variant data.

const COOKIE = "jj_cart";
const MAX_QTY_PER_LINE = 10;

async function currentCustomerId() {
  const user = await getCustomerUser();
  if (!user) return null;
  return (await ensureCustomer(user)).id;
}

async function anonymousCart() {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? db.cart.findUnique({ where: { anonymousToken: token }, include: { items: true } }) : null;
}

/**
 * Finds the visitor's cart, merging an anonymous cart into the customer's.
 * Memoised per render so the header and page don't both try to merge.
 */
const resolveCart = cache(async function resolveCart() {
  const customerId = await currentCustomerId();
  const anon = await anonymousCart();
  if (!customerId) return { cart: anon, customerId: null };

  let cart = await db.cart.findFirst({ where: { customerId }, include: { items: true } });
  if (anon && anon.id !== cart?.id) {
    if (!cart) {
      cart = await db.cart.update({
        where: { id: anon.id },
        data: { customerId, anonymousToken: null },
        include: { items: true },
      });
    } else {
      for (const item of anon.items) {
        const existing = cart.items.find((i) => i.variantId === item.variantId);
        await db.cartItem.upsert({
          where: { cartId_variantId: { cartId: cart.id, variantId: item.variantId } },
          create: { cartId: cart.id, variantId: item.variantId, quantity: item.quantity, priceAtAdd: item.priceAtAdd },
          update: { quantity: Math.min(MAX_QTY_PER_LINE, (existing?.quantity ?? 0) + item.quantity) },
        });
      }
      await db.cart.delete({ where: { id: anon.id } });
      cart = await db.cart.findUnique({ where: { id: cart.id }, include: { items: true } });
    }
  }
  return { cart, customerId };
});

/** For Server Actions only (may set a cookie). */
async function getOrCreateCart() {
  const { cart, customerId } = await resolveCart();
  if (cart) return cart;
  if (customerId) return db.cart.create({ data: { customerId }, include: { items: true } });
  const token = randomBytes(24).toString("base64url");
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 180,
  });
  return db.cart.create({ data: { anonymousToken: token }, include: { items: true } });
}

export type CartActionResult = { ok: true } | { ok: false; error: string };

export async function addItem(variantId: string, quantity = 1): Promise<CartActionResult> {
  const variant = await db.variant.findFirst({
    where: { id: variantId, isActive: true, archivedAt: null, product: { status: "ACTIVE" } },
  });
  if (!variant) return { ok: false, error: "This option is no longer available." };

  const cart = await getOrCreateCart();
  const existing = cart.items.find((i) => i.variantId === variantId);
  const wanted = Math.min(MAX_QTY_PER_LINE, (existing?.quantity ?? 0) + quantity);
  const available = variant.stockOnHand - variant.stockReserved;
  if (available <= 0) return { ok: false, error: "Sorry, this option has just sold out." };
  if (wanted > available) return { ok: false, error: `Only ${available} available.` };

  await db.cartItem.upsert({
    where: { cartId_variantId: { cartId: cart.id, variantId } },
    create: { cartId: cart.id, variantId, quantity: wanted, priceAtAdd: variant.price },
    update: { quantity: wanted },
  });
  return { ok: true };
}

export async function setQuantity(itemId: string, quantity: number): Promise<CartActionResult> {
  const { cart } = await resolveCart();
  const item = cart?.items.find((i) => i.id === itemId);
  if (!item) return { ok: false, error: "Item not found." };
  if (quantity <= 0) {
    await db.cartItem.delete({ where: { id: item.id } });
    return { ok: true };
  }
  const variant = await db.variant.findUnique({ where: { id: item.variantId } });
  const available = variant ? variant.stockOnHand - variant.stockReserved : 0;
  const capped = Math.min(quantity, MAX_QTY_PER_LINE, Math.max(available, 0));
  if (capped <= 0) return { ok: false, error: "This option is sold out." };
  await db.cartItem.update({ where: { id: item.id }, data: { quantity: capped } });
  return capped < quantity ? { ok: false, error: `Only ${capped} available.` } : { ok: true };
}

export type CartLine = {
  id: string;
  variantId: string;
  productName: string;
  productSlug: string;
  imagePublicId: string | undefined;
  variantLabel: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  available: number;
  priceChanged: boolean;
  problem: "unavailable" | "insufficient" | null;
};

export type CartSummary = {
  lines: CartLine[];
  count: number;
  subtotal: number;
  canCheckout: boolean;
};

const EMPTY: CartSummary = { lines: [], count: 0, subtotal: 0, canCheckout: false };

export async function getCartSummary(): Promise<CartSummary> {
  const { cart } = await resolveCart();
  if (!cart || cart.items.length === 0) return EMPTY;

  const items = await db.cartItem.findMany({
    where: { cartId: cart.id },
    orderBy: { createdAt: "asc" },
    include: {
      variant: {
        include: {
          product: { include: { images: { orderBy: { sortOrder: "asc" } } } },
          optionValues: { include: { optionValue: { include: { option: true } } } },
        },
      },
    },
  });

  const lines = items.map((item): CartLine => {
    const v = item.variant;
    const values = [...v.optionValues].sort((a, b) => a.optionValue.option.sortOrder - b.optionValue.option.sortOrder);
    const valueIds = new Set(values.map((o) => o.optionValueId));
    const image = v.product.images.find((i) => i.optionValueId && valueIds.has(i.optionValueId)) ?? v.product.images[0];
    const available = Math.max(0, v.stockOnHand - v.stockReserved);
    const live = v.isActive && !v.archivedAt && v.product.status === "ACTIVE";
    return {
      id: item.id,
      variantId: v.id,
      productName: v.product.name,
      productSlug: v.product.slug,
      imagePublicId: image?.cloudinaryPublicId,
      variantLabel: values.map((o) => o.optionValue.value).join(" / "),
      quantity: item.quantity,
      unitPrice: v.price,
      lineTotal: v.price * item.quantity,
      available,
      priceChanged: v.price !== item.priceAtAdd,
      problem: !live || available === 0 ? "unavailable" : item.quantity > available ? "insufficient" : null,
    };
  });

  const valid = lines.filter((l) => !l.problem);
  return {
    lines,
    count: lines.reduce((n, l) => n + l.quantity, 0),
    subtotal: valid.reduce((s, l) => s + l.lineTotal, 0),
    canCheckout: lines.length > 0 && lines.every((l) => !l.problem),
  };
}

/** After the customer has seen a price change, accept the new price. */
export async function acknowledgePrices() {
  const { cart } = await resolveCart();
  if (!cart) return;
  const items = await db.cartItem.findMany({ where: { cartId: cart.id }, include: { variant: true } });
  for (const i of items) {
    if (i.priceAtAdd !== i.variant.price) {
      await db.cartItem.update({ where: { id: i.id }, data: { priceAtAdd: i.variant.price } });
    }
  }
}
