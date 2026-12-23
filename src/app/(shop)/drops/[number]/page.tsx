import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ProductGrid } from "@/components/product/product-card";
import { ListingSkeleton } from "@/components/shop/product-listing";
import { getDropIssue } from "@/lib/catalogue/queries";
import { dropLabel, dropTime } from "@/lib/drops/format";

const parse = (value: string) => (/^\d{1,4}$/.test(value) ? Number(value) : null);

export async function generateMetadata(props: PageProps<"/drops/[number]">): Promise<Metadata> {
  const n = parse((await props.params).number);
  const issue = n == null ? null : await getDropIssue(n);
  if (!issue?.drop) return { title: "Not found" };
  const title = `${dropLabel(issue.drop.number)}${issue.drop.title ? `: ${issue.drop.title}` : ""}`;
  return { title, description: `${issue.pieces.length} pieces in ${title} at Kemikouture.` };
}

export default function DropPage(props: PageProps<"/drops/[number]">) {
  return (
    <section className="container-page py-12 sm:py-16">
      <Suspense fallback={<div className="min-h-svh"><div className="h-28 border-b-2 border-ink" /><div className="mt-12"><ListingSkeleton /></div></div>}>
        <DropView params={props.params} />
      </Suspense>
    </section>
  );
}

async function DropView({ params }: Pick<PageProps<"/drops/[number]">, "params">) {
  const n = parse((await params).number);
  const issue = n == null ? null : await getDropIssue(n);
  if (!issue?.drop) notFound();
  const { drop, pieces } = issue;
  // Pieces still for sale first, sold-out ones after them.
  const ordered = [...pieces.filter((p) => p.availability !== "sold_out"), ...pieces.filter((p) => p.availability === "sold_out")];

  return (
    <>
      <PageHeader
        breadcrumb={<Link href="/drops" className="hover:text-ink">Past drops</Link>}
        title={dropLabel(drop.number)}
        accent={drop.title ?? undefined}
        aside={
          <p className="figures text-sm font-bold">
            {drop.releasedAt && `Out ${dropTime(drop.releasedAt)} · `}
            {pieces.length} {pieces.length === 1 ? "piece" : "pieces"}
          </p>
        }
      />
      <p className="mt-4 max-w-xl text-muted">Every piece has a code like 04-12. Quote it when you message us about a piece.</p>
      <div className="mt-8">
        {ordered.length > 0 ? <ProductGrid products={ordered} /> : <p className="text-lg">No pieces in this drop yet.</p>}
      </div>
    </>
  );
}
