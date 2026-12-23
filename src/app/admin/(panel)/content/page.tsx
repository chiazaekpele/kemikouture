import Link from "next/link";
import { Suspense } from "react";
import { SiteCopyForm } from "@/components/admin/content-forms";
import { Card, PageHeader } from "@/components/admin/ui";
import { requireOwner } from "@/lib/auth/session";
import { getSiteCopy } from "@/lib/content/site-copy";

export const metadata = { title: "Site content" };

export default function SiteContentPage() {
  return (
    <>
      <PageHeader title="Site content" />
      <Suspense fallback={<p className="text-muted">Loading…</p>}><Content /></Suspense>
    </>
  );
}

async function Content() {
  await requireOwner();
  return (
    <div className="space-y-4">
      <p className="max-w-2xl text-sm text-muted">
        The words and hero photo on your home page, Our story page, banner and footer. Changes show on the site straight after you
        save. Clear a field to hide it. <Link href="/" target="_blank" className="underline">View the site ↗</Link>
      </p>
      <Card><SiteCopyForm copy={await getSiteCopy()} /></Card>
    </div>
  );
}
