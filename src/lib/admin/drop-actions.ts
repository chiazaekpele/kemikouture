"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { fromLagosInput } from "@/lib/drops/format";

// Drops: the owner prepares pieces as drafts in a drop, announces its time,
// then releases it, which puts every ready piece on sale at once.

export type DropActionState = { ok?: boolean; error?: string; message?: string };

const id = z.string().min(1).max(64);

const dropSchema = z.object({
  id: z.string().max(64).optional(),
  number: z.coerce.number({ error: "Enter the drop number" }).int().min(1, "Drop numbers start at 1").max(9999),
  title: z.string().trim().max(60).optional().transform((v) => v || null),
  liveAt: z
    .string()
    .trim()
    .optional()
    .transform((v, ctx) => {
      if (!v) return null;
      const d = fromLagosInput(v);
      if (Number.isNaN(d.getTime())) {
        ctx.addIssue({ code: "custom", message: "Enter a valid date and time" });
        return z.NEVER;
      }
      return d;
    }),
});

function refresh() {
  revalidateTag("catalogue", "max");
  revalidateTag("drops", "max");
  revalidatePath("/admin/drops");
}

export async function saveDrop(_prev: DropActionState, formData: FormData): Promise<DropActionState> {
  await requireOwner();
  const parsed = dropSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form" };
  const d = parsed.data;
  const clash = await db.drop.findFirst({ where: { number: d.number, ...(d.id ? { NOT: { id: d.id } } : {}) }, select: { id: true } });
  if (clash) return { error: `There is already a drop ${d.number}.` };
  const data = { number: d.number, title: d.title, liveAt: d.liveAt };
  if (d.id) await db.drop.update({ where: { id: d.id }, data });
  else await db.drop.create({ data });
  refresh();
  return { ok: true };
}

/** Puts every draft piece in the drop that has a photo and stock on sale. */
export async function releaseDrop(dropId: string): Promise<DropActionState> {
  await requireOwner();
  const did = id.parse(dropId);
  const drafts = await db.product.findMany({
    where: { dropId: did, status: "DRAFT" },
    select: {
      id: true,
      name: true,
      _count: { select: { images: true, variants: { where: { isActive: true, archivedAt: null } } } },
    },
  });
  const ready = drafts.filter((p) => p._count.images > 0 && p._count.variants > 0);
  const notReady = drafts.filter((p) => !ready.includes(p));
  const now = new Date();
  await db.$transaction([
    db.product.updateMany({ where: { id: { in: ready.map((p) => p.id) } }, data: { status: "ACTIVE", publishedAt: now } }),
    db.drop.update({ where: { id: did }, data: { releasedAt: now } }),
  ]);
  refresh();
  revalidatePath("/admin/products");
  const message = notReady.length
    ? `Released ${ready.length} ${ready.length === 1 ? "piece" : "pieces"}. Still drafts (need a photo or stock): ${notReady.map((p) => p.name).join(", ")}.`
    : `Released ${ready.length} ${ready.length === 1 ? "piece" : "pieces"}.`;
  return { ok: true, message };
}

/** Takes a released drop back to "coming soon". Pieces already on sale stay on sale. */
export async function unreleaseDrop(dropId: string): Promise<DropActionState> {
  await requireOwner();
  await db.drop.update({ where: { id: id.parse(dropId) }, data: { releasedAt: null } });
  refresh();
  return { ok: true };
}

/** Deletes a drop that hasn't been released; its pieces stay as products, just not in a drop. */
export async function deleteDrop(dropId: string): Promise<DropActionState> {
  await requireOwner();
  const did = id.parse(dropId);
  const drop = await db.drop.findUniqueOrThrow({ where: { id: did }, select: { releasedAt: true } });
  if (drop.releasedAt) return { error: "A released drop can’t be deleted." };
  await db.$transaction([
    db.product.updateMany({ where: { dropId: did }, data: { dropId: null, dropCode: null } }),
    db.drop.delete({ where: { id: did } }),
  ]);
  refresh();
  revalidatePath("/admin/products");
  return { ok: true };
}
