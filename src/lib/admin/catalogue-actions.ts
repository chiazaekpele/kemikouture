"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { LAGOS_LGA_NAMES, NIGERIAN_STATES } from "@/lib/nigeria";
import { imageId } from "./image-id";

// Categories, collections and delivery zones (PRD AD-7, AD-8).

export type ActionState = { ok?: boolean; error?: string };

const id = z.string().min(1).max(64);
const optText = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);
const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 80);

function first(error: z.ZodError) {
  return error.issues[0]?.message ?? "Invalid input";
}

// ─── Categories ─────────────────────────────────────────────────────────────

const categorySchema = z.object({
  id: z.string().max(64).optional(),
  name: z.string().trim().min(2, "Enter a category name").max(60),
  slug: z.string().trim().max(80).optional(),
  description: optText(300),
  imageUrl: imageId("kemikouture/categories"),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  isVisible: z.literal("on").optional(),
});

export async function saveCategory(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireOwner();
  const parsed = categorySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: first(parsed.error) };
  const d = parsed.data;
  const slug = slugify(d.slug || d.name);
  const clash = await db.category.findFirst({ where: { slug, ...(d.id ? { NOT: { id: d.id } } : {}) }, select: { id: true } });
  if (clash) return { error: `The URL “${slug}” is already used by another category.` };
  const data = { name: d.name, slug, description: d.description, imageUrl: d.imageUrl, sortOrder: d.sortOrder, isVisible: Boolean(d.isVisible) };
  if (d.id) await db.category.update({ where: { id: d.id }, data });
  else await db.category.create({ data });
  revalidateTag("catalogue", "max");
  revalidatePath("/admin/categories");
  return { ok: true };
}

export async function archiveCategory(categoryId: string): Promise<ActionState> {
  await requireOwner();
  const cid = id.parse(categoryId);
  await db.category.update({ where: { id: cid }, data: { archivedAt: new Date(), isVisible: false } });
  revalidateTag("catalogue", "max");
  revalidatePath("/admin/categories");
  return { ok: true };
}

// ─── Delivery zones ─────────────────────────────────────────────────────────

const zoneSchema = z.object({
  id: z.string().max(64).optional(),
  name: z.string().trim().min(2, "Name the delivery option").max(80),
  fee: z.coerce.number({ error: "Fee must be a number" }).min(0).max(1_000_000).transform((n) => Math.round(n * 100)),
  etaText: z.string().trim().min(2, "Describe the delivery time").max(80),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  isPickup: z.literal("on").optional(),
  isActive: z.literal("on").optional(),
});

export async function saveZone(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireOwner();
  const parsed = zoneSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: first(parsed.error) };
  const d = parsed.data;
  const states = formData.getAll("states").map(String).filter((s): s is (typeof NIGERIAN_STATES)[number] => (NIGERIAN_STATES as readonly string[]).includes(s));
  if (!d.isPickup && states.length === 0) return { error: "Choose at least one state, or mark this as pickup." };
  const data = { name: d.name, fee: d.fee, etaText: d.etaText, sortOrder: d.sortOrder, isPickup: Boolean(d.isPickup), isActive: Boolean(d.isActive), states };
  if (d.id) await db.deliveryZone.update({ where: { id: d.id }, data });
  else await db.deliveryZone.create({ data });
  revalidatePath("/admin/delivery");
  return { ok: true };
}

// Per-area price lists: one delivery option per Lagos LGA, and one per state
// outside Lagos. An empty price means "we don't deliver there".

const AREA_DEFAULT_ETA = { lga: "1-3 working days", state: "3-7 working days" } as const;

export async function saveAreaZones(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireOwner();
  const kind = z.enum(["lga", "state"]).parse(formData.get("kind"));
  const names: readonly string[] = kind === "lga" ? LAGOS_LGA_NAMES : NIGERIAN_STATES.filter((s) => s !== "Lagos");
  const existing = await db.deliveryZone.findMany({ where: { area: { startsWith: `${kind}:` } } });

  const writes = [];
  for (const [i, name] of names.entries()) {
    const feeRaw = String(formData.get(`fee:${name}`) ?? "").replace(/[₦,\s]/g, "");
    const eta = String(formData.get(`eta:${name}`) ?? "").trim().slice(0, 80);
    const fee = feeRaw === "" ? null : Number(feeRaw);
    if (fee !== null && (!Number.isFinite(fee) || fee < 0 || fee > 1_000_000)) return { error: `Check the price for ${name}.` };
    const area = `${kind}:${name}`;
    const row = existing.find((z) => z.area === area);
    if (!row && fee === null) continue;
    const data = {
      name,
      states: [kind === "lga" ? "Lagos" : name],
      lgas: kind === "lga" ? [name] : [],
      fee: fee === null ? (row?.fee ?? 0) : Math.round(fee * 100),
      etaText: eta || row?.etaText || AREA_DEFAULT_ETA[kind],
      isActive: fee !== null,
      sortOrder: (kind === "lga" ? 0 : 100) + i,
    };
    writes.push(db.deliveryZone.upsert({ where: { area }, create: { ...data, area }, update: data }));
  }
  await db.$transaction(writes);
  revalidatePath("/admin/delivery");
  return { ok: true };
}
