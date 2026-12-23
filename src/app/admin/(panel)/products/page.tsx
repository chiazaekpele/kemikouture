import Link from "next/link";
import { Suspense } from "react";
import { Badge, PageHeader, Table, Td } from "@/components/admin/ui";
import { requireOwner } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatNaira } from "@/lib/money";

export const metadata = { title: "Products" };

export default function ProductsPage(props: PageProps<"/admin/products">) {
  return (
    <>
      <PageHeader title="Products">
        <Link href="/admin/products/new" className="btn-primary px-4 py-2">+ Add a product</Link>
      </PageHeader>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Products searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function Products({ searchParams }: Pick<PageProps<"/admin/products">, "searchParams">) {
  await requireOwner();
  const sp = await searchParams;
  const status = ["ACTIVE", "DRAFT", "ARCHIVED"].includes(String(sp.status)) ? (sp.status as "ACTIVE" | "DRAFT" | "ARCHIVED") : undefined;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const products = await db.product.findMany({
    where: {
      ...(status ? { status } : { status: { not: "ARCHIVED" } }),
      ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
    },
    orderBy: { updatedAt: "desc" },
    include: {
      categories: { include: { category: { select: { name: true } } } },
      variants: { where: { archivedAt: null }, select: { price: true, stockOnHand: true, stockReserved: true, isActive: true } },
      _count: { select: { images: true } },
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <ul className="flex gap-2 text-xs">
          {[undefined, "ACTIVE", "DRAFT", "ARCHIVED"].map((s) => (
            <li key={s ?? "all"}>
              <Link href={s ? `/admin/products?status=${s}` : "/admin/products"} className={`block rounded-full border px-4 py-1.5 ${status === s ? "border-ink bg-ink text-paper" : "border-rule bg-white"}`}>
                {s ? s[0] + s.slice(1).toLowerCase() : "All current"}
              </Link>
            </li>
          ))}
        </ul>
        <form className="flex" action="/admin/products">
          <label htmlFor="product-search" className="sr-only">Search products</label>
          <input id="product-search" name="q" defaultValue={q} placeholder="Search by name" className="input py-2 text-sm" />
          <button className="btn-primary px-4 py-2">Search</button>
        </form>
      </div>
      {products.length === 0 ? (
        <p className="text-muted">No products yet. <Link href="/admin/products/new" className="underline">Add your first product</Link>; it takes a couple of minutes.</p>
      ) : (
        <Table head={["Product", "Status", "Categories", "Price", "Stock", "Photos"]}>
          {products.map((p) => {
            const prices = p.variants.map((v) => v.price);
            const stock = p.variants.filter((v) => v.isActive).reduce((s, v) => s + v.stockOnHand - v.stockReserved, 0);
            return (
              <tr key={p.id} className="hover:bg-wash/30">
                <Td><Link href={`/admin/products/${p.id}`} className="font-semibold underline underline-offset-4">{p.name}</Link></Td>
                <Td><Badge value={p.status} /></Td>
                <Td className="text-xs">{p.categories.map((c) => c.category.name).join(", ") || "-"}</Td>
                <Td className="whitespace-nowrap">
                  {prices.length ? (Math.min(...prices) === Math.max(...prices) ? formatNaira(prices[0]) : `${formatNaira(Math.min(...prices))} – ${formatNaira(Math.max(...prices))}`) : formatNaira(p.basePrice)}
                </Td>
                <Td>{p.variants.length ? <span className={stock === 0 ? "font-semibold text-pink-ink" : ""}>{stock}</span> : <span className="text-muted">No variants</span>}</Td>
                <Td>{p._count.images || <span className="text-pink-ink">0</span>}</Td>
              </tr>
            );
          })}
        </Table>
      )}
    </div>
  );
}
