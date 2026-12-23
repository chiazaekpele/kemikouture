import Link from "next/link";
import { Suspense } from "react";
import { QuickAdjust } from "@/components/admin/catalogue-forms";
import { PageHeader, Table, Td } from "@/components/admin/ui";
import { requireOwner } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata = { title: "Inventory" };

const dateFmt = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const REASON: Record<string, string> = { RESTOCK: "Restock", CORRECTION: "Correction", DAMAGE: "Damage", ORDER: "Sold", ORDER_CANCELLED: "Order cancelled", RETURN: "Return" };

export default function InventoryPage(props: PageProps<"/admin/inventory">) {
  return (
    <>
      <PageHeader title="Inventory" />
      <Suspense fallback={<p className="text-muted">Loading…</p>}><Inventory searchParams={props.searchParams} /></Suspense>
    </>
  );
}

async function Inventory({ searchParams }: Pick<PageProps<"/admin/inventory">, "searchParams">) {
  await requireOwner();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const low = sp.low === "1";
  const [variants, log] = await Promise.all([
    db.variant.findMany({
      where: {
        archivedAt: null,
        product: { status: { not: "ARCHIVED" } },
        ...(q ? { OR: [{ sku: { contains: q, mode: "insensitive" } }, { product: { name: { contains: q, mode: "insensitive" } } }] } : {}),
      },
      orderBy: [{ product: { name: "asc" } }, { sku: "asc" }],
      take: 200,
      include: { product: { select: { id: true, name: true } }, optionValues: { include: { optionValue: { include: { option: true } } } } },
    }),
    db.inventoryAdjustment.findMany({ orderBy: { createdAt: "desc" }, take: 25, include: { variant: { select: { sku: true } } } }),
  ]);
  const rows = variants
    .map((v) => ({ ...v, available: v.stockOnHand - v.stockReserved }))
    .filter((v) => !low || v.available <= v.lowStockThreshold);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <form className="flex" action="/admin/inventory">
          <label htmlFor="inv-search" className="sr-only">Search SKU or product</label>
          <input id="inv-search" name="q" defaultValue={q} placeholder="SKU or product" className="input py-2 text-sm" />
          {low && <input type="hidden" name="low" value="1" />}
          <button className="btn-primary px-4 py-2">Search</button>
        </form>
        <Link href={low ? "/admin/inventory" : "/admin/inventory?low=1"} className="text-sm underline">{low ? "Show all" : "Low stock only"}</Link>
      </div>
      <Table head={["Product", "Variant", "SKU", "Available", "On hand", "Adjust"]}>
        {rows.map((v) => (
          <tr key={v.id}>
            <Td><Link href={`/admin/products/${v.product.id}`} className="underline underline-offset-4">{v.product.name}</Link></Td>
            <Td className="text-xs">{[...v.optionValues].sort((a, b) => a.optionValue.option.sortOrder - b.optionValue.option.sortOrder).map((o) => o.optionValue.value).join(" / ") || "-"}{!v.isActive && <span className="text-muted"> (off sale)</span>}</Td>
            <Td className="font-mono text-xs">{v.sku}</Td>
            <Td><span className={v.available <= v.lowStockThreshold ? "font-semibold text-pink-ink" : ""}>{v.available}</span></Td>
            <Td>{v.stockOnHand}{v.stockReserved ? <span className="text-xs text-muted"> ({v.stockReserved} held)</span> : null}</Td>
            <Td><QuickAdjust variantId={v.id} /></Td>
          </tr>
        ))}
      </Table>
      {rows.length === 0 && <p className="text-muted">No variants match.</p>}

      <div>
        <h2 className="label mb-3 text-ink-soft">Recent stock changes</h2>
        <Table head={["When", "SKU", "Change", "Reason", "Note"]}>
          {log.map((a) => (
            <tr key={a.id}>
              <Td className="whitespace-nowrap text-xs">{dateFmt.format(a.createdAt)}</Td>
              <Td className="font-mono text-xs">{a.variant.sku}</Td>
              <Td className={a.delta < 0 ? "text-pink-ink" : "text-success"}>{a.delta > 0 ? `+${a.delta}` : a.delta}</Td>
              <Td>{REASON[a.reason] ?? a.reason}</Td>
              <Td className="text-xs">{a.note ?? ""}</Td>
            </tr>
          ))}
        </Table>
      </div>
    </div>
  );
}
