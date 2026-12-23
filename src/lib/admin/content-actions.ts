"use server";

import { revalidatePath, revalidateTag, updateTag } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth/session";
import { POLICY_PAGES } from "@/lib/content/pages";
import { db } from "@/lib/db";
import { saveSiteCopy, siteCopySchema } from "@/lib/content/site-copy";
import { saveSiteSettings, settingsSchema } from "@/lib/settings";

export type ActionState = { ok?: boolean; error?: string };

export async function updateSettings(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireOwner();
  const raw = Object.fromEntries(formData);
  const parsed = settingsSchema.safeParse({ ...raw, lowStockAlerts: raw.lowStockAlerts === "on" });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await saveSiteSettings(parsed.data);
  updateTag("settings");
  // Contact details and social links appear on prerendered pages (footer, contact).
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updateSiteCopy(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireOwner();
  const raw = Object.fromEntries(formData);
  const parsed = siteCopySchema.safeParse({ ...raw, bannerEnabled: raw.bannerEnabled === "on" });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await saveSiteCopy(parsed.data);
  // Read-your-own-writes: the next page load shows the new words, not the cached ones.
  updateTag("copy");
  // The copy appears on prerendered pages (banner, footer), so expire those too.
  revalidatePath("/", "layout");
  return { ok: true };
}

const slugs = POLICY_PAGES.map((p) => p.slug) as [string, ...string[]];

export async function savePage(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireOwner();
  const parsed = z
    .object({
      slug: z.enum(slugs),
      body: z.string().trim().max(30_000),
      publish: z.enum(["draft", "publish"]),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { slug, body, publish } = parsed.data;
  if (publish === "publish" && body.length < 50) return { error: "Write the full policy before publishing." };
  const title = POLICY_PAGES.find((p) => p.slug === slug)!.title;
  const status = publish === "publish" ? "PUBLISHED" : "DRAFT";
  await db.page.upsert({ where: { slug }, create: { slug, title, body, status }, update: { body, status } });
  revalidateTag(`page:${slug}`, "max");
  revalidatePath("/admin/pages");
  return { ok: true };
}

export async function markMessageHandled(messageId: string, handled: boolean) {
  await requireOwner();
  await db.contactMessage.update({ where: { id: z.string().min(1).max(64).parse(messageId) }, data: { handledAt: handled ? new Date() : null } });
  revalidatePath("/admin/messages");
}
