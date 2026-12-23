import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge, Card, Table, Td } from "@/components/admin/ui";
import { getCustomer } from "@/lib/admin/customers";
import { requireOwner } from "@/lib/auth/session";
import { formatNaira } from "@/lib/money";
import { STATUS_LABEL } from "@/lib/orders/status";

export const metadata = { title: "Customer" };

const dateFmt = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric" });

export default function CustomerPage(props: PageProps<"/admin/customers/[id]">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <CustomerDetail params={props.params} />
    </Suspense>
  );
}

async function CustomerDetail({ params }: Pick<PageProps<"/admin/customers/[id]">, "params">) {
  await requireOwner();
  const { id } = await params;
  const found = await getCustomer(id);
  if (!found) notFound();
  const { customer: c, spent, paidOrders } = found;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/customers" className="text-sm text-muted underline underline-offset-4">← Customers</Link>
        <h1 className="title-card mt-3">{c.fullName}</h1>
        <p className="mt-1 text-sm text-muted">Customer since {dateFmt.format(c.createdAt)}</p>
      </div>

      <div className="grid gap-4 f-sm:grid-cols-3">
        <Card title="Lifetime spend"><p className="text-2xl font-semibold">{formatNaira(spent)}</p></Card>
        <Card title="Paid orders"><p className="text-2xl font-semibold">{paidOrders}</p></Card>
        <Card title="Average order"><p className="text-2xl font-semibold">{paidOrders ? formatNaira(Math.round(spent / paidOrders)) : "-"}</p></Card>
      </div>

      <div className="grid gap-4 f-lg:grid-cols-2">
        <Card title="Contact">
          <dl className="grid grid-cols-[7rem_1fr] gap-y-2 text-sm">
            <dt className="text-muted">Email</dt><dd><a href={`mailto:${c.email}`} className="underline underline-offset-4">{c.email}</a></dd>
            <dt className="text-muted">Phone</dt><dd>{c.phone ? <a href={`tel:${c.phone}`} className="underline underline-offset-4">{c.phone}</a> : "-"}</dd>
            <dt className="text-muted">State</dt><dd>{c.state || "-"}</dd>
            <dt className="text-muted">LGA</dt><dd>{c.lga || "-"}</dd>
          </dl>
        </Card>
        <Card title="Saved addresses">
          {c.addresses.length === 0 ? (
            <p className="text-sm text-muted">None saved.</p>
          ) : (
            <ul className="space-y-3 text-sm">
              {c.addresses.map((a) => (
                <li key={a.id}>
                  {a.isDefault && <span className="mr-2 text-xs font-semibold">Default</span>}
                  {[a.line1, a.line2, a.landmark, [a.lga, a.state].filter(Boolean).join(", ")].filter(Boolean).join(", ")}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <section className="space-y-3">
        <h2 className="title-card">Orders</h2>
        {c.orders.length === 0 ? (
          <p className="text-sm text-muted">No orders yet.</p>
        ) : (
          <Table head={["Order", "Placed", "Items", "Total", "Status"]}>
            {c.orders.map((o) => (
              <tr key={o.id} className="hover:bg-wash/30">
                <Td><Link href={`/admin/orders/${o.orderNumber}`} className="font-semibold underline underline-offset-4">{o.orderNumber}</Link></Td>
                <Td className="whitespace-nowrap">{dateFmt.format(o.createdAt)}</Td>
                <Td>{o._count.items}</Td>
                <Td className="whitespace-nowrap">{formatNaira(o.total)}</Td>
                <Td><Badge value={o.status} label={STATUS_LABEL[o.status]} /></Td>
              </tr>
            ))}
          </Table>
        )}
      </section>
    </div>
  );
}
