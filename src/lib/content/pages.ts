import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/db";

// Owner-editable pages (PRD PL-1, AD-10). Policy text must come from the
// business (PRD O-5, O-6); until a page is published the site says it is
// being finalised instead of showing invented terms.

export const POLICY_PAGES = [
  { slug: "delivery", title: "Delivery" },
  { slug: "returns", title: "Returns & exchanges" },
  { slug: "privacy", title: "Privacy policy" },
  { slug: "terms", title: "Terms of sale" },
] as const;

export type PolicySlug = (typeof POLICY_PAGES)[number]["slug"];

export async function getPublishedPage(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("pages", `page:${slug}`);
  return db.page.findFirst({ where: { slug, status: "PUBLISHED" }, select: { title: true, body: true, updatedAt: true } });
}
