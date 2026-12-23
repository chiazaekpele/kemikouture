import Link from "next/link";
import { Suspense } from "react";
import { PageHeader, Table, Td } from "@/components/admin/ui";
import { listCustomers } from "@/lib/admin/customers";
import { requireOwner } from "@/lib/auth/session";
import { formatNaira } from "@/lib/money";

export const metadata = { title: "Customers" };

const dateFmt = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric" });

export default function CustomersPage(props: PageProps<"/admin/customers">) {
  return (
    <>
      <PageHeader title="Customers" />
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Customers searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function Customers({ searchParams }: Pick<PageProps<"/admin/customers">, "searchParams">) {
  await requireOwner();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const sort = sp.sort === "newest" ? "newest" : "spent";
  const customers = await listCustomers({ q, sort });
  const totalSpent = customers.reduce((sum, c) => sum + c.spent, 0);
  const sortHref = (s: string) => `/admin/customers?${new URLSearchParams({ ...(q ? { q } : {}), ...(s === "newest" ? { sort: s } : {}) })}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-muted">
          {customers.length} {customers.length === 1 ? "customer" : "customers"}
          {q ? ` matching “${q}”` : ""} · {formatNaira(totalSpent)} spent in total
        </p>
        <form className="flex" action="/admin/customers">
          {sort === "newest" && <input type="hidden" name="sort" value="newest" />}
          <label htmlFor="customer-search" className="sr-only">Search customers</label>
          <input id="customer-search" name="q" defaultValue={q} placeholder="Name, email or phone" className="input py-2 text-sm" />
          <button className="btn-primary px-4 py-2">Search</button>
        </form>
      </div>
      <p className="flex gap-4 text-sm">
        <span className="text-muted">Sort by</span>
        <Link href={sortHref("spent")} className={sort === "spent" ? "font-semibold underline underline-offset-4" : "underline-offset-4 hover:underline"}>Most spent</Link>
        <Link href={sortHref("newest")} className={sort === "newest" ? "font-semibold underline underline-offset-4" : "underline-offset-4 hover:underline"}>Newest</Link>
      </p>

      {customers.length === 0 ? (
        <p className="text-muted">{q ? "No customers found." : "No customers yet. They appear here when they create an account."}</p>
      ) : (
        <Table head={["Customer", "Location", "Joined", "Orders", "Lifetime spend", "Last order"]}>
          {customers.map((c) => (
            <tr key={c.id} className="hover:bg-wash/30">
              <Td>
                <Link href={`/admin/customers/${c.id}`} className="font-semibold underline underline-offset-4">{c.fullName}</Link>
                <span className="block text-xs text-muted">{c.email} · {c.phone || "no phone"}</span>
              </Td>
              <Td>{[c.lga, c.state].filter(Boolean).join(", ") || "-"}</Td>
              <Td className="whitespace-nowrap">{dateFmt.format(c.createdAt)}</Td>
              <Td>{c.orders}</Td>
              <Td className="whitespace-nowrap font-semibold">{formatNaira(c.spent)}</Td>
              <Td className="whitespace-nowrap">{c.lastOrderAt ? dateFmt.format(c.lastOrderAt) : "-"}</Td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
