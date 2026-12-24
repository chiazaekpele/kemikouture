import Link from "next/link";
import { Suspense } from "react";
import { Badge, Card, PageHeader, Table, Td } from "@/components/admin/ui";
import { requireOwner } from "@/lib/auth/session";
import { getDashboardData } from "@/lib/admin/dashboard";
import { formatNaira } from "@/lib/money";

export default function AdminDashboard() {
  return (
    <>
      <PageHeader title="Dashboard" />
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Dashboard />
      </Suspense>
    </>
  );
}

async function Dashboard() {
  await requireOwner();
  const { attention, toFulfil, sales, lowStock, failedLoads } = await getDashboardData();
  const count = (s: string) => toFulfil.find((g) => g.status === s)?._count ?? 0;

  return (
    <div className="space-y-8">
      {failedLoads > 0 && (
        <Card title="The shop didn’t load for some customers" className="border-pink-ink">
          <p className="text-sm">
            In the last 7 days the shop failed to start on {failedLoads} {failedLoads === 1 ? "visit" : "visits"}.{" "}
            <Link href="/admin/health" className="font-semibold underline underline-offset-4">See which phones</Link>
          </p>
        </Card>
      )}
      {attention.length > 0 && (
        <Card title="Needs attention" className="border-pink-ink">
          <ul className="space-y-2 text-sm">
            {attention.map((o) => (
              <li key={o.id}>
                <Link href={`/admin/orders/${o.orderNumber}`} className="font-semibold underline underline-offset-4">{o.orderNumber}</Link>{" "}
                <span className="text-muted">: {o.attentionReason}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="New, to confirm" value={count("PAID")} href="/admin/orders?status=PAID" />
        <Stat label="Confirmed, to send" value={count("PROCESSING")} href="/admin/orders?status=PROCESSING" />
        <Stat label="In transit" value={count("DISPATCHED")} href="/admin/orders?status=DISPATCHED" />
        <Stat label="Sales, last 30 days" value={formatNaira(sales._sum.total ?? 0)} sub={`${sales._count} orders`} />
      </div>

      <div>
        <h2 className="label mb-3 text-ink-soft">Low stock</h2>
        {lowStock.length === 0 ? (
          <p className="text-sm text-muted">Nothing is running low.</p>
        ) : (
          <Table head={["Product", "SKU", "Available", "Alert at"]}>
            {lowStock.map((v) => (
              <tr key={v.id}>
                <Td><Link href={`/admin/products/${v.productId}`} className="underline underline-offset-4">{v.name}</Link></Td>
                <Td className="font-mono text-xs">{v.sku}</Td>
                <Td>{v.available === 0 ? <Badge value="CANCELLED" label="Sold out" /> : v.available}</Td>
                <Td>{v.threshold}</Td>
              </tr>
            ))}
          </Table>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, sub, href }: { label: string; value: string | number; sub?: string; href?: string }) {
  const body = (
    <div className="h-full rounded-none border border-rule bg-white p-5 transition-colors hover:border-ink">
      <p className="text-[0.8125rem] font-medium tracking-wide text-ink-soft">{label}</p>
      <p className="title-section mt-3">{value}</p>
      {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
    </div>
  );
  return href ? <Link href={href} className="block hover:opacity-80">{body}</Link> : body;
}
