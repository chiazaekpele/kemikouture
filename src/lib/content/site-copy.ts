import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";

// Storefront copy the owner edits in Admin → Site content. Defaults come from
// the founder's own answers on the discovery form (23 Dec 2026), used until she
// saves her own.

const line = (max: number, fallback: string) => z.string().trim().max(max).default(fallback);
const image = z.string().trim().regex(/^(kemikouture\/site\/[\w/-]+)?$/, "Unexpected image id").default("");

export const siteCopySchema = z.object({
  bannerEnabled: z.boolean().default(true),
  bannerText: line(120, "Order on the website and get your order faster"),

  heroImage: image,
  heroTitle: line(200, "The most affordable clothings, worth more than the price."),
  heroSubtitle: line(160, "Thrift and brand-new ladies’ wears: dresses, tops, skirts and more."),

  categoriesTitle: line(60, "Shop by category"),
  newInTitle: line(60, "In this drop"),

  featureImage: image,
  featureTitle: line(120, "Order here, get it faster."),
  featureText: line(300, "Make an account to track every order, see what you bought before and save pieces to your wishlist. We deliver worldwide."),
  featureButton: line(30, "Create an account"),

  aboutTitle: line(160, "Fashion made affordable for my girlies."),
  aboutText: line(
    600,
    "We sell the best affordable thrift wears and new clothings. The quality of the clothes you get is more than the price.",
  ),

  storyImage: image,
  storyTitle: line(160, "Our story"),
  storyBody: line(
    4000,
    [
      "We sell the best affordable thrift wears and new clothings.",
      "I started because I wanted to make fashion more affordable for my girlies.",
      "The quality of the clothes you would be getting is more than the price.",
      "Kemikouture is for students and working-class women, and we deliver worldwide.",
    ].join("\n\n"),
  ),

  footerTagline: line(60, "Clothing brand"),
});

export type SiteCopy = z.infer<typeof siteCopySchema>;

const KEY = "copy";

export async function getSiteCopy(): Promise<SiteCopy> {
  "use cache";
  cacheLife("hours");
  cacheTag("copy");
  const row = await db.siteSetting.findUnique({ where: { key: KEY } });
  return siteCopySchema.parse(row?.value ?? {});
}

export async function saveSiteCopy(value: SiteCopy) {
  await db.siteSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}

/** Paragraphs separated by blank lines. */
export const paragraphs = (value: string) => value.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

/** One item per line. */
export const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);
