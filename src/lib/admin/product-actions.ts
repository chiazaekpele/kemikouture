"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { InventoryReason, ProductStatus } from "@/generated/prisma/enums";
import { requireOwner } from "@/lib/auth/session";
import { signUpload, type UploadSignature } from "@/lib/cloudinary-sign";
import { db } from "@/lib/db";
import { compareSizes, readChoices, type Choice } from "./option-presets";

// Catalogue management (PRD AD-2 – AD-4). Every mutation re-checks the owner,
// validates input, and revalidates the cached storefront.

export type ActionState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> };

const id = z.string().min(1).max(64);
/** Restocked items warn when this many or fewer are left. */
const DEFAULT_LOW_STOCK = 2;
const naira = (label: string) =>
  z.coerce.number({ error: `${label} must be a number` }).min(0, `${label} can’t be negative`).max(100_000_000).transform((n) => Math.round(n * 100));
const optNaira = z
  .string()
  .trim()
  .optional()
  .transform((v, ctx) => {
    if (!v) return null;
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0) {
      ctx.addIssue({ code: "custom", message: "Enter a valid amount" });
      return z.NEVER;
    }
    return Math.round(n * 100);
  });
const text = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);

function slugify(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 80);
}

function fieldErrors(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0])] ??= issue.message;
  return out;
}

async function refresh(productId: string) {
  const p = await db.product.findUnique({ where: { id: productId }, select: { slug: true } });
  revalidateTag("catalogue", "max");
  if (p) revalidateTag(`product:${p.slug}`, "max");
  revalidatePath(`/admin/products/${productId}`);
  revalidatePath("/admin/products");
}

async function uniqueSlug(base: string, exceptId?: string) {
  let slug = base || "product";
  for (let n = 2; ; n++) {
    const clash = await db.product.findFirst({ where: { slug, ...(exceptId ? { NOT: { id: exceptId } } : {}) }, select: { id: true } });
    if (!clash) return slug;
    slug = `${base}-${n}`;
  }
}

// ─── Product details ────────────────────────────────────────────────────────

const detailsSchema = z.object({
  name: z.string().trim().min(2, "Enter a product name").max(120),
  slug: z.string().trim().max(80).optional(),
  description: z.string().trim().max(5000).default(""),
  fabric: text(1000),
  care: text(1000),
  basePrice: naira("Price"),
  compareAtPrice: optNaira,
  seoTitle: text(70),
  seoDescription: text(160),
  isFeatured: z.literal("on").optional(),
  isOneOff: z.literal("on").optional(),
  dropId: z.string().max(64).optional().transform((v) => v || null),
});

/** The piece's code in its drop: unchanged when it stays put, the next free number when it moves in. */
async function dropPlacement(dropId: string | null, current?: { dropId: string | null; dropCode: number | null }) {
  if (!dropId) return { dropId: null, dropCode: null };
  if (current?.dropId === dropId) return { dropId, dropCode: current.dropCode };
  const last = await db.product.aggregate({ where: { dropId }, _max: { dropCode: true } });
  return { dropId, dropCode: (last._max.dropCode ?? 0) + 1 };
}

function categoryIds(formData: FormData) {
  return formData.getAll("categoryIds").map(String).filter(Boolean).slice(0, 20);
}

export async function createProduct(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireOwner();
  const parsed = detailsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Please check the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const slug = await uniqueSlug(slugify(d.slug || d.name));
  const product = await db.product.create({
    data: {
      name: d.name,
      slug,
      description: d.description,
      fabric: d.fabric,
      care: d.care,
      basePrice: d.basePrice,
      compareAtPrice: d.compareAtPrice,
      seoTitle: d.seoTitle,
      seoDescription: d.seoDescription,
      isFeatured: Boolean(d.isFeatured),
      isOneOff: Boolean(d.isOneOff),
      ...(await dropPlacement(d.dropId)),
      status: "DRAFT",
      categories: { create: categoryIds(formData).map((categoryId) => ({ categoryId })) },
    },
  });
  // Sizes and colours picked on the new-product form.
  for (const kind of ["size", "colour"] as const) {
    const choices = readChoices(formData, kind);
    if (choices.length) await createOption(product.id, KIND_NAME[kind], choices);
  }
  // A one-size piece gets its single stock line now, so quantities are ready to fill in.
  await syncVariants(product.id);
  revalidatePath("/admin/products");
  redirect(`/admin/products/${product.id}`);
}

export async function updateProduct(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireOwner();
  const productId = id.parse(formData.get("productId"));
  const parsed = detailsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Please check the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const before = await db.product.findUniqueOrThrow({ where: { id: productId }, select: { slug: true, basePrice: true, compareAtPrice: true, dropId: true, dropCode: true, isOneOff: true } });
  const placement = await dropPlacement(d.dropId, before);
  const slug = await uniqueSlug(slugify(d.slug || d.name), productId);
  const cats = categoryIds(formData);
  await db.$transaction(async (tx) => {
    await tx.product.update({
      where: { id: productId },
      data: {
        name: d.name,
        slug,
        description: d.description,
        fabric: d.fabric,
        care: d.care,
        basePrice: d.basePrice,
        compareAtPrice: d.compareAtPrice,
        seoTitle: d.seoTitle,
        seoDescription: d.seoDescription,
        isFeatured: Boolean(d.isFeatured),
        isOneOff: Boolean(d.isOneOff),
        ...placement,
      },
    });
    // Switching One of a kind on stops its sizes counting as running low; switching it off restores the usual alert level.
    if (Boolean(d.isOneOff) !== before.isOneOff) {
      await tx.variant.updateMany({ where: { productId }, data: { lowStockThreshold: d.isOneOff ? 0 : DEFAULT_LOW_STOCK } });
    }
    // Sizes still on the old product price follow the new one; sizes given
    // their own price keep it.
    if (d.basePrice !== before.basePrice) {
      await tx.variant.updateMany({ where: { productId, price: before.basePrice }, data: { price: d.basePrice } });
    }
    if (d.compareAtPrice !== before.compareAtPrice) {
      await tx.variant.updateMany({ where: { productId, compareAtPrice: before.compareAtPrice }, data: { compareAtPrice: d.compareAtPrice } });
    }
    await tx.productCategory.deleteMany({ where: { productId, categoryId: { notIn: cats } } });
    for (const categoryId of cats) {
      await tx.productCategory.upsert({ where: { productId_categoryId: { productId, categoryId } }, create: { productId, categoryId }, update: {} });
    }
  });
  if (before.slug !== slug) revalidateTag(`product:${before.slug}`, "max");
  await refresh(productId);
  revalidatePath("/admin/drops");
  return { ok: true };
}

export async function setProductStatus(productId: string, status: ProductStatus): Promise<ActionState> {
  await requireOwner();
  const pid = id.parse(productId);
  const s = z.enum(ProductStatus).parse(status);
  if (s === "ACTIVE") {
    const [variants, images] = await Promise.all([
      db.variant.count({ where: { productId: pid, isActive: true, archivedAt: null } }),
      db.productImage.count({ where: { productId: pid } }),
    ]);
    if (images === 0) return { error: "Add at least one photo before putting it on sale." };
    if (variants === 0) {
      const hidden = await db.variant.count({ where: { productId: pid, OR: [{ isActive: false }, { archivedAt: { not: null } }] } });
      return {
        error: hidden
          ? "Everything is hidden from customers. Tap “Make all available to buy” above, then try again."
          : "Add its sizes or set its quantity before putting it on sale.",
      };
    }
  }
  const current = await db.product.findUniqueOrThrow({ where: { id: pid }, select: { publishedAt: true } });
  await db.product.update({
    where: { id: pid },
    data: { status: s, publishedAt: s === "ACTIVE" && !current.publishedAt ? new Date() : undefined },
  });
  await refresh(pid);
  return { ok: true };
}

// ─── Options and variants ───────────────────────────────────────────────────

export async function addOption(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireOwner();
  const parsed = z
    .object({
      productId: id,
      name: z.string().trim().min(1, "Name the option (e.g. Length)").max(40),
      values: z.string().trim().min(1, "Add at least one value").max(500),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { productId, name, values } = parsed.data;
  const choices = [...new Set(values.split(",").map((v) => v.trim()).filter(Boolean))].slice(0, 30).map((value) => ({ value, swatchHex: null }));
  const result = await createOption(productId, name, choices);
  if (result.ok) await refresh(productId);
  return result;
}

const KIND_NAME = { size: "Size", colour: "Colour" } as const;
const isKind = (kind: keyof typeof KIND_NAME, name: string) => (kind === "size" ? /^sizes?$/i : /^colou?rs?$/i).test(name.trim());

/**
 * Sizes or colours from the editor's quick picks and typed extras: adds them
 * to the product's Size or Colour option, creating the option if needed.
 */
export async function addChoices(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireOwner();
  const productId = id.parse(formData.get("productId"));
  const kind = z.enum(["size", "colour"]).parse(formData.get("kind"));
  const choices = readChoices(formData, kind);
  if (choices.length === 0) return { error: kind === "size" ? "Tick or type at least one size." : "Tick or add at least one colour." };
  const options = await db.productOption.findMany({ where: { productId }, include: { values: true } });
  const existing = options.find((o) => isKind(kind, o.name));
  if (!existing) {
    const result = await createOption(productId, KIND_NAME[kind], choices);
    if (result.ok) await refresh(productId);
    return result;
  }
  const have = new Set(existing.values.map((v) => v.value.toLowerCase()));
  const fresh = choices.filter((c) => !have.has(c.value.toLowerCase()));
  if (fresh.length === 0) return { error: "Those are already added." };
  await db.productOptionValue.createMany({
    data: fresh.map((c, i) => ({ optionId: existing.id, value: c.value, swatchHex: c.swatchHex, sortOrder: existing.values.length + i })),
  });
  if (kind === "size") await sortSizeValues(existing.id);
  await syncVariants(productId);
  await refresh(productId);
  return { ok: true };
}

/** Puts a Size option's values in standard order (S, M, L… then 8, 10, 12), however they were added. */
async function sortSizeValues(optionId: string) {
  const values = await db.productOptionValue.findMany({ where: { optionId }, select: { id: true, value: true } });
  values.sort((a, b) => compareSizes(a.value, b.value));
  await db.$transaction(values.map((v, i) => db.productOptionValue.update({ where: { id: v.id }, data: { sortOrder: i } })));
}

/** Adds an option with its values. A new option changes every combination, so the current ones are replaced, as long as none has stock or orders yet. */
async function createOption(productId: string, name: string, choices: Choice[]): Promise<ActionState> {
  if (choices.length === 0) return { error: "Add at least one value" };
  const exists = await db.productOption.findFirst({ where: { productId, name: { equals: name, mode: "insensitive" } } });
  if (exists) return { error: `This product already has a “${name}” option.` };
  const current = await db.variant.findMany({ where: { productId }, select: { id: true, ...TOUCHED, _count: { select: { orderItems: true, optionValues: true } } } });
  // A one-size piece getting its first sizes or colours: its single stock line is replaced by one per
  // size/colour (its count is set again in step 3), as long as it has never been ordered or held in a checkout.
  const firstChoice = current.length === 1 && current[0]._count.optionValues === 0;
  const blocked = firstChoice
    ? current[0]._count.orderItems > 0 || current[0].stockReserved > 0
    : current.some(touched);
  if (blocked) {
    return {
      error: firstChoice
        ? "This piece already has orders, so its sizes and colours can’t be changed this way. Make a new product for the new version."
        : "Some sizes already have stock or orders. Set their quantities to 0 first, or add to an existing option instead.",
    };
  }
  const order = await db.productOption.count({ where: { productId } });
  const sorted = isKind("size", name) ? [...choices].sort((a, b) => compareSizes(a.value, b.value)) : choices;
  await db.$transaction([
    db.variant.deleteMany({ where: { id: { in: current.map((v) => v.id) } } }),
    db.productOption.create({
      data: { productId, name, sortOrder: order, values: { create: sorted.map((c, i) => ({ value: c.value, swatchHex: c.swatchHex, sortOrder: i })) } },
    }),
  ]);
  await syncVariants(productId);
  return { ok: true };
}

export async function addOptionValue(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireOwner();
  const parsed = z
    .object({
      optionId: id,
      value: z.string().trim().min(1, "Enter a value").max(40),
      swatchHex: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Pick a colour for the swatch").optional().or(z.literal("").transform(() => undefined)),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const option = await db.productOption.findUniqueOrThrow({ where: { id: parsed.data.optionId }, include: { _count: { select: { values: true } } } });
  const clash = await db.productOptionValue.findFirst({ where: { optionId: option.id, value: { equals: parsed.data.value, mode: "insensitive" } } });
  if (clash) return { error: "That value already exists." };
  await db.productOptionValue.create({
    data: { optionId: option.id, value: parsed.data.value, swatchHex: parsed.data.swatchHex ?? null, sortOrder: option._count.values },
  });
  await syncVariants(option.productId);
  await refresh(option.productId);
  return { ok: true };
}

export async function deleteOptionValue(valueId: string): Promise<ActionState> {
  await requireOwner();
  const value = await db.productOptionValue.findUniqueOrThrow({
    where: { id: id.parse(valueId) },
    include: { option: true, variants: { include: { variant: { select: { id: true, archivedAt: true, ...TOUCHED } } } } },
  });
  const live = value.variants.map((v) => v.variant).filter((v) => !v.archivedAt);
  if (live.some(touched)) {
    return { error: `“${value.value}” has stock or orders. Set its quantities to 0 first.` };
  }
  await db.$transaction([
    db.variant.deleteMany({ where: { id: { in: live.map((v) => v.id) } } }),
    db.productOptionValue.delete({ where: { id: value.id } }),
  ]);
  await refresh(value.option.productId);
  return { ok: true };
}

/** Creates any missing size × colour × style combinations, with stock 0. */
export async function generateVariants(productId: string): Promise<ActionState> {
  await requireOwner();
  const pid = id.parse(productId);
  const created = await syncVariants(pid);
  if (created === null) return { error: "Every option needs at least one value." };
  await refresh(pid);
  return { ok: true };
}

// A variant someone has stocked, reserved or ordered is kept; untouched ones
// can be replaced freely while the owner is still setting up sizes.
const TOUCHED = { stockOnHand: true, stockReserved: true, _count: { select: { orderItems: true } } } as const;
const touched = (v: { stockOnHand: number; stockReserved: number; _count: { orderItems: number } }) =>
  v.stockOnHand > 0 || v.stockReserved > 0 || v._count.orderItems > 0;

/** Adds the missing combinations; null when an option has no values yet. */
async function syncVariants(pid: string): Promise<number | null> {
  const product = await db.product.findUniqueOrThrow({
    where: { id: pid },
    include: {
      options: { orderBy: { sortOrder: "asc" }, include: { values: { orderBy: { sortOrder: "asc" } } } },
      variants: { include: { optionValues: true } },
    },
  });
  const lists = product.options.map((o) => o.values);
  if (lists.some((l) => l.length === 0)) return null;
  const combos = lists.reduce<(typeof lists)[number][]>((acc, list) => acc.flatMap((a) => list.map((v) => [...a, v])), [[]]);
  const key = (ids: string[]) => [...ids].sort().join("|");
  const existing = new Set(product.variants.map((v) => key(v.optionValues.map((o) => o.optionValueId))));

  let created = 0;
  for (const combo of combos) {
    if (existing.has(key(combo.map((v) => v.id)))) continue;
    const skuBase = [product.slug.toUpperCase().slice(0, 20), ...combo.map((v) => v.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))].join("-");
    let sku = skuBase;
    for (let n = 2; await db.variant.findUnique({ where: { sku }, select: { id: true } }); n++) sku = `${skuBase}-${n}`;
    await db.variant.create({
      data: {
        productId: pid,
        sku,
        price: product.basePrice,
        compareAtPrice: product.compareAtPrice,
        lowStockThreshold: product.isOneOff ? 0 : DEFAULT_LOW_STOCK,
        optionValues: { create: combo.map((v) => ({ optionValueId: v.id })) },
      },
    });
    created++;
  }
  return created;
}

const variantSchema = z.object({
  variantId: id,
  sku: z.string().trim().min(1, "SKU is required").max(60).regex(/^[A-Za-z0-9._-]+$/, "SKU: letters, numbers, . _ - only"),
  price: naira("Price"),
  compareAtPrice: optNaira,
  lowStockThreshold: z.coerce.number().int().min(0).max(1000),
  isActive: z.literal("on").optional(),
});

export async function updateVariant(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireOwner();
  const parsed = variantSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const clash = await db.variant.findFirst({ where: { sku: d.sku, NOT: { id: d.variantId } }, select: { id: true } });
  if (clash) return { error: `SKU ${d.sku} is already used.` };
  const v = await db.variant.update({
    where: { id: d.variantId },
    data: { sku: d.sku, price: d.price, compareAtPrice: d.compareAtPrice, lowStockThreshold: d.lowStockThreshold, isActive: Boolean(d.isActive), ...(d.isActive ? { archivedAt: null } : {}) },
  });
  await refresh(v.productId);
  return { ok: true };
}

/** Lets customers buy every size and colour of a product again (undoes unticked "Customers can buy this size"). */
export async function makeAllVariantsAvailable(productId: string): Promise<ActionState> {
  await requireOwner();
  const pid = id.parse(productId);
  await db.variant.updateMany({ where: { productId: pid, OR: [{ isActive: false }, { archivedAt: { not: null } }] }, data: { isActive: true, archivedAt: null } });
  await refresh(pid);
  return { ok: true };
}

// ─── Stock (PRD AD-4) ───────────────────────────────────────────────────────

export async function adjustStock(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user } = await requireOwner();
  const parsed = z
    .object({
      variantId: id,
      delta: z.coerce.number().int("Whole numbers only").min(-10_000).max(10_000).refine((n) => n !== 0, "Enter a change other than 0"),
      reason: z.enum(InventoryReason).refine((r) => r !== "ORDER" && r !== "ORDER_CANCELLED", "Choose a reason"),
      note: text(200),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  try {
    const v = await db.$transaction(async (tx) => {
      const variant = await tx.variant.update({ where: { id: d.variantId }, data: { stockOnHand: { increment: d.delta } } });
      await tx.inventoryAdjustment.create({ data: { variantId: d.variantId, delta: d.delta, reason: d.reason, note: d.note, actorUserId: user.id } });
      return variant;
    });
    await refresh(v.productId);
    revalidatePath("/admin/inventory");
    return { ok: true };
  } catch (err) {
    // Variant_stock_check: stock can't drop below 0 or below units held in checkouts.
    if (String(err).includes("Variant_stock_check")) return { error: "Stock can’t go below zero or below units held in unpaid checkouts." };
    throw err;
  }
}

/** Sets "quantity in stock" for several sizes at once, logging each change. */
export async function setQuantities(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user } = await requireOwner();
  const wanted = new Map<string, number>();
  for (const [key, raw] of formData) {
    if (!key.startsWith("qty:") || typeof raw !== "string" || raw.trim() === "") continue;
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 0 || n > 100_000) return { error: "Quantities are whole numbers, 0 or more." };
    wanted.set(id.parse(key.slice(4)), n);
  }
  // Rows that carry a "Customers can buy" tick-box (marked avail:<id>) also save that choice.
  const availability = new Map<string, boolean>();
  for (const [key] of formData) if (key.startsWith("avail:")) availability.set(id.parse(key.slice(6)), formData.has(`active:${key.slice(6)}`));
  const variants = await db.variant.findMany({
    where: { id: { in: [...new Set([...wanted.keys(), ...availability.keys()])] } },
    select: { id: true, productId: true, stockOnHand: true, stockReserved: true, isActive: true, archivedAt: true },
  });
  const toggles = variants.filter((v) => availability.has(v.id) && availability.get(v.id) !== (v.isActive && !v.archivedAt));
  const changes = variants.filter((v) => wanted.has(v.id) && wanted.get(v.id) !== v.stockOnHand);
  if (changes.some((v) => wanted.get(v.id)! < v.stockReserved)) {
    return { error: "A quantity can’t go below the pieces held in unpaid checkouts." };
  }
  await db.$transaction([
    ...toggles.map((v) =>
      db.variant.update({ where: { id: v.id }, data: availability.get(v.id) ? { isActive: true, archivedAt: null } : { isActive: false } }),
    ),
    ...changes.flatMap((v) => {
      const delta = wanted.get(v.id)! - v.stockOnHand;
      return [
        db.variant.update({ where: { id: v.id }, data: { stockOnHand: { increment: delta } } }),
        db.inventoryAdjustment.create({ data: { variantId: v.id, delta, reason: delta > 0 ? "RESTOCK" : "CORRECTION", note: "Quantity set", actorUserId: user.id } }),
      ];
    }),
  ]);
  for (const pid of new Set([...changes, ...toggles].map((v) => v.productId))) await refresh(pid);
  revalidatePath("/admin/inventory");
  return { ok: true };
}

// ─── Images (TRD §6.4) ──────────────────────────────────────────────────────

export async function getUploadSignature(productId: string): Promise<UploadSignature> {
  await requireOwner();
  return signUpload(`kemikouture/products/${id.parse(productId)}`, "Image uploads need the Cloudinary keys in the environment.");
}

export async function addImage(productId: string, publicId: string, alt: string, optionValueId?: string | null): Promise<ActionState> {
  await requireOwner();
  const pid = id.parse(productId);
  const pub = z.string().min(1).max(300).regex(/^kemikouture\/products\/[\w/-]+$/, "Unexpected image id").parse(publicId);
  // A colour the photo shows, picked before uploading; it must be one of this product's own.
  const colour = optionValueId
    ? await db.productOptionValue.findFirst({ where: { id: id.parse(optionValueId), option: { productId: pid } }, select: { id: true } })
    : null;
  const count = await db.productImage.count({ where: { productId: pid } });
  await db.productImage.create({ data: { productId: pid, cloudinaryPublicId: pub, alt: alt.slice(0, 200), sortOrder: count, optionValueId: colour?.id ?? null } });
  await refresh(pid);
  return { ok: true };
}

export async function updateImage(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireOwner();
  const parsed = z
    .object({ imageId: id, alt: z.string().trim().min(1, "Describe the image for screen readers").max(200), optionValueId: z.string().max(64).optional() })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const img = await db.productImage.update({
    where: { id: parsed.data.imageId },
    data: { alt: parsed.data.alt, optionValueId: parsed.data.optionValueId || null },
  });
  await refresh(img.productId);
  return { ok: true };
}

export async function moveImage(imageId: string, direction: "up" | "down"): Promise<ActionState> {
  await requireOwner();
  const img = await db.productImage.findUniqueOrThrow({ where: { id: id.parse(imageId) } });
  const all = await db.productImage.findMany({ where: { productId: img.productId }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  const i = all.findIndex((x) => x.id === img.id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= all.length) return { ok: true };
  [all[i], all[j]] = [all[j], all[i]];
  await db.$transaction(all.map((x, n) => db.productImage.update({ where: { id: x.id }, data: { sortOrder: n } })));
  await refresh(img.productId);
  return { ok: true };
}

export async function deleteImage(imageId: string): Promise<ActionState> {
  await requireOwner();
  const img = await db.productImage.delete({ where: { id: id.parse(imageId) } });
  // The Cloudinary asset is left in place; it can be cleaned up from the Cloudinary console.
  await refresh(img.productId);
  return { ok: true };
}
