import type { MetadataRoute } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { POLICY_PAGES } from "@/lib/content/pages";
import { db } from "@/lib/db";
import { site } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");
  cacheTag("catalogue", "pages");
  const [products, categories, pages, drops] = await Promise.all([
    db.product.findMany({ where: { status: "ACTIVE" }, select: { slug: true, updatedAt: true } }),
    db.category.findMany({ where: { isVisible: true, archivedAt: null }, select: { slug: true, updatedAt: true } }),
    db.page.findMany({ where: { status: "PUBLISHED", slug: { in: POLICY_PAGES.map((p) => p.slug) } }, select: { slug: true, updatedAt: true } }),
    db.drop.findMany({ where: { releasedAt: { not: null } }, select: { number: true, updatedAt: true } }),
  ]);
  const u = (path: string) => `${site.url}${path}`;
  return [
    { url: u("/"), changeFrequency: "daily", priority: 1 },
    { url: u("/shop"), changeFrequency: "daily", priority: 0.9 },
    { url: u("/drops"), changeFrequency: "weekly", priority: 0.9 },
    ...drops.map((d) => ({ url: u(`/drops/${d.number}`), lastModified: d.updatedAt, priority: 0.8 })),
    { url: u("/our-story"), changeFrequency: "monthly" },
    { url: u("/contact"), changeFrequency: "yearly" },
    ...products.map((p) => ({ url: u(`/products/${p.slug}`), lastModified: p.updatedAt, priority: 0.8 })),
    ...categories.map((c) => ({ url: u(`/shop/${c.slug}`), lastModified: c.updatedAt })),
    ...pages.map((p) => ({ url: u(`/policies/${p.slug}`), lastModified: p.updatedAt })),
  ];
}
