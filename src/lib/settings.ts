import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";

// Business details the owner edits in Admin → Settings. They start empty; the
// owner fills them in. Anything empty is hidden on the site rather than shown
// as a placeholder.

export const settingsSchema = z.object({
  contactEmail: z.string().trim().email("Enter a valid email").or(z.literal("")).default(""),
  phone: z.string().trim().max(30).default(""),
  whatsapp: z.string().trim().regex(/^(\d{10,15})?$/, "WhatsApp: digits only, with country code, e.g. 2348012345678").default(""),
  instagram: z.string().trim().url("Instagram: full link").or(z.literal("")).default(""),
  tiktok: z.string().trim().url("TikTok: full link").or(z.literal("")).default(""),
  facebook: z.string().trim().url("Facebook: full link").or(z.literal("")).default(""),
  // Bank transfer details shown at checkout. Checkout stays closed until all three are set.
  bankName: z.string().trim().max(60).default(""),
  accountNumber: z.string().trim().regex(/^(\d{10})?$/, "Account number: the 10 digits").default(""),
  accountName: z.string().trim().max(100).default(""),
  ownerAlertEmail: z.string().trim().email("Enter a valid email").or(z.literal("")).default(""),
  lowStockAlerts: z.boolean().default(true),
});

export type SiteSettings = z.infer<typeof settingsSchema>;

const KEY = "site";

export async function getSiteSettings(): Promise<SiteSettings> {
  "use cache";
  cacheLife("hours");
  cacheTag("settings");
  const row = await db.siteSetting.findUnique({ where: { key: KEY } });
  return settingsSchema.parse(row?.value ?? {});
}

export async function saveSiteSettings(value: SiteSettings) {
  await db.siteSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}

/** The owner's bank details, or null until all three are filled in. */
export function bankDetails(s: SiteSettings) {
  return s.bankName && s.accountNumber && s.accountName
    ? { bankName: s.bankName, accountNumber: s.accountNumber, accountName: s.accountName }
    : null;
}

/** Where owner notifications go: Settings first, then the env fallback. */
export async function ownerAlertEmail() {
  const s = await getSiteSettings();
  return s.ownerAlertEmail || process.env.OWNER_NOTIFICATION_EMAIL || null;
}
