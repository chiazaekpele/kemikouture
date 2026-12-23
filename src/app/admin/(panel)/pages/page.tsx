import Link from "next/link";
import { Suspense } from "react";
import { PageEditor } from "@/components/admin/content-forms";
import { Badge, Card, PageHeader } from "@/components/admin/ui";
import { requireOwner } from "@/lib/auth/session";
import { POLICY_PAGES } from "@/lib/content/pages";
import { db } from "@/lib/db";

export const metadata = { title: "Pages" };

export default function PagesPage() {
  return (
    <>
      <PageHeader title="Policy pages" />
      <Suspense fallback={<p className="text-muted">Loading…</p>}><Pages /></Suspense>
    </>
  );
}

async function Pages() {
  await requireOwner();
  const pages = await db.page.findMany({ where: { slug: { in: POLICY_PAGES.map((p) => p.slug) } } });
  return (
    <div className="space-y-6">
      <p className="max-w-2xl text-sm text-muted">
        These pages are linked from the footer, product pages and checkout. Until a page is published, customers see a short
        note that it’s being finalised, with a link to contact you.
      </p>
      {POLICY_PAGES.map((p) => {
        const page = pages.find((x) => x.slug === p.slug);
        const published = page?.status === "PUBLISHED";
        return (
          <Card key={p.slug}>
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <h2 className="title-card">{p.title}</h2>
              <Badge value={published ? "ACTIVE" : "DRAFT"} label={published ? "Published" : page ? "Draft" : "Not written"} />
              <Link href={`/policies/${p.slug}`} target="_blank" className="text-sm underline">View ↗</Link>
            </div>
            <PageEditor slug={p.slug} title={p.title} body={page?.body ?? ""} published={published} />
          </Card>
        );
      })}
    </div>
  );
}
