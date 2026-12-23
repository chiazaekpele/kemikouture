import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { getReleasedDrops } from "@/lib/catalogue/queries";
import { dropLabel, dropTime } from "@/lib/drops/format";

export const metadata = { title: "Past drops", description: "Every Kemikouture drop, newest first." };

export default function DropsPage() {
  return (
    <section className="container-page py-12 sm:py-16">
      <PageHeader title="Past drops" intro="Every drop, newest first. Thrift pieces are one of a kind, so some will be sold out." />
      <Suspense fallback={<div className="h-40" />}>
        <DropList />
      </Suspense>
    </section>
  );
}

async function DropList() {
  const drops = await getReleasedDrops();
  if (drops.length === 0) {
    return (
      <p className="mt-8 text-lg">
        The first drop isn’t out yet. <Link href="/shop" className="link-arrow">Shop what’s in now</Link>
      </p>
    );
  }
  return (
    <ol className="divide-y divide-ink/15">
      {drops.map((d) => (
        <li key={d.id}>
          <Link href={`/drops/${d.number}`} className="group flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4 sm:py-5">
            <span className="font-display text-[clamp(1.25rem,3.33vw,3rem)] font-black tracking-[-0.02em] group-hover:italic">
              {dropLabel(d.number)}
              {d.title && <em className="font-bold"> {d.title}</em>}
            </span>
            <span className="figures text-sm font-bold text-muted">{d.releasedAt && `Out ${dropTime(d.releasedAt)}`}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
