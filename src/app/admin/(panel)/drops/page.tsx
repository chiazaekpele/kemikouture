import Link from "next/link";
import { Suspense } from "react";
import { DropActions, DropForm } from "@/components/admin/drop-forms";
import { Badge, Card, PageHeader } from "@/components/admin/ui";
import { requireOwner } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { dropLabel, dropTime, pieceCode, toLagosInput } from "@/lib/drops/format";

export const metadata = { title: "Drops" };

export default function DropsPage() {
  return (
    <>
      <PageHeader title="Drops">
        <Link href="/admin/products/new" className="btn-primary min-h-10 px-4 py-2">Add a piece</Link>
      </PageHeader>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Drops />
      </Suspense>
    </>
  );
}

async function Drops() {
  await requireOwner();
  const drops = await db.drop.findMany({
    orderBy: { number: "desc" },
    include: {
      products: {
        orderBy: { dropCode: "asc" },
        select: { id: true, name: true, status: true, dropCode: true, isFeatured: true },
      },
    },
  });
  const nextNumber = (drops[0]?.number ?? 0) + 1;

  return (
    <div className="space-y-6">
      <p className="max-w-2xl text-sm text-muted">
        Add a drop, then add pieces to it from the product page (they stay hidden as drafts). When it’s time, press{" "}
        <strong className="text-body">Release drop now</strong> and every piece with a photo and stock goes on sale at once.
      </p>
      <Card title="Add a drop">
        <DropForm nextNumber={nextNumber} />
      </Card>
      {drops.length === 0 && <p className="text-sm text-muted">No drops yet.</p>}
      {drops.map((d) => {
        const drafts = d.products.filter((p) => p.status === "DRAFT").length;
        return (
          <section key={d.id} className="space-y-4 border-2 border-ink bg-white p-5 f-sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="title-section">
                {dropLabel(d.number)}
                {d.title && <em className="font-bold"> {d.title}</em>}
              </h2>
              <p className="text-sm">
                {d.releasedAt ? (
                  <Badge value="ACTIVE" label={`Released ${dropTime(d.releasedAt)}`} />
                ) : (
                  <Badge value="DRAFT" label={d.liveAt ? `Coming ${dropTime(d.liveAt)}` : "Not released"} />
                )}
              </p>
            </div>
            {d.products.length > 0 ? (
              <ul className="divide-y divide-rule border-y border-rule text-sm">
                {d.products.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 py-2.5">
                    <span className="figures w-12 shrink-0 font-bold">{p.dropCode ? pieceCode(d.number, p.dropCode) : "–"}</span>
                    <Link href={`/admin/products/${p.id}`} className="min-w-0 flex-1 truncate hover:underline">
                      {p.name}
                      {p.isFeatured && <span className="text-pink-ink"> · star piece</span>}
                    </Link>
                    <Badge value={p.status} label={p.status === "ACTIVE" ? "On sale" : p.status === "DRAFT" ? "Draft" : "Archived"} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">No pieces yet. Open a product and choose this drop under “Drop”.</p>
            )}
            <DropActions dropId={d.id} released={Boolean(d.releasedAt)} draftCount={drafts} />
            <details>
              <summary className="cursor-pointer text-sm underline underline-offset-4">Edit number, name or time</summary>
              <div className="mt-4">
                <DropForm drop={{ id: d.id, number: d.number, title: d.title, liveAtInput: d.liveAt ? toLagosInput(d.liveAt) : "" }} />
              </div>
            </details>
          </section>
        );
      })}
    </div>
  );
}
