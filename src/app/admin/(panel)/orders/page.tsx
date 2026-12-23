import Link from "next/link";
import { Suspense } from "react";
import { Badge, PageHeader, Table, Td } from "@/components/admin/ui";
import type { OrderStatus } from "@/generated/prisma/enums";
import { requireOwner } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatNaira } from "@/lib/money";
import { reconcilePendingOrders } from "@/lib/orders/service";
import { STATUS_LABEL } from "@/lib/orders/status";
import { ORDER_FILTERS, lagosToday, ordersWhere, parseDateRange, shiftDay } from "@/lib/admin/order-filters";

export const metadata = { title: "Orders" };

const FILTERS = ORDER_FILTERS;
const PAGE_SIZE = 30;
const dateFmt = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" });
const dayFmt = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const showDay = (d: string) => dayFmt.format(new Date(`${d}T00:00:00Z`));

function datePresets(today: string) {
  const monthStart = `${today.slice(0, 8)}01`;
  const lastMonthStart = shiftDay(monthStart, { months: -1 });
  return [
    { label: "Today", from: today, to: today },
    { label: "Yesterday", from: shiftDay(today, { days: -1 }), to: shiftDay(today, { days: -1 }) },
    { label: "Last 7 days", from: shiftDay(today, { days: -6 }), to: today },
    { label: "This month", from: monthStart, to: today },
    { label: "Last month", from: lastMonthStart, to: shiftDay(monthStart, { days: -1 }) },
  ];
}

export default function OrdersPage(props: PageProps<"/admin/orders">) {
  return (
    <>
      <PageHeader title="Orders" />
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Orders searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function Orders({ searchParams }: Pick<PageProps<"/admin/orders">, "searchParams">) {
  await requireOwner();
  await reconcilePendingOrders();
  const sp = await searchParams;
  const status = (FILTERS.includes(sp.status as OrderStatus) ? sp.status : "ALL") as OrderStatus | "ALL";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const page = Math.max(1, Number(sp.page) || 1);
  const { from, to } = parseDateRange(sp.from, sp.to);
  const today = lagosToday();

  const where = ordersWhere(status, q, { from, to });
  const [orders, total] = await Promise.all([
    db.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      select: { id: true, orderNumber: true, status: true, total: true, createdAt: true, email: true, needsAttention: true, shippingAddress: true, customer: { select: { fullName: true } }, _count: { select: { items: true } } },
    }),
    db.order.count({ where }),
  ]);
  const href = (p: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams(Object.entries({ status, q, from, to, page, ...p }).flatMap(([k, v]) => (v && v !== "ALL" && !(k === "page" && v === 1) ? [[k, String(v)]] : [])));
    return `/admin/orders${qs.size ? `?${qs}` : ""}`;
  };
  const exportParams = new URLSearchParams({ ...(status !== "ALL" ? { status } : {}), ...(q ? { q } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}) });
  const rangeLabel =
    from && to ? (from === to ? showDay(from) : `${showDay(from)} to ${showDay(to)}`) : from ? `From ${showDay(from)}` : to ? `Up to ${showDay(to)}` : null;
  const exportQuery = exportParams.size ? `?${exportParams}` : "";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <ul className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <li key={f}>
              <Link href={href({ status: f, page: 1 })} className={`block rounded-full border px-4 py-1.5 text-xs ${status === f ? "border-ink bg-ink text-paper" : "border-rule bg-white hover:border-ink"}`}>
                {f === "ALL" ? "All" : STATUS_LABEL[f]}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <form action="/admin/orders" className="flex flex-wrap items-end gap-3 rounded-none border border-rule bg-white p-4">
        {status !== "ALL" && <input type="hidden" name="status" value={status} />}
        <div className="min-w-48 flex-1">
          <label htmlFor="order-search" className="mb-1 block text-xs text-muted">Search</label>
          <input id="order-search" name="q" type="search" defaultValue={q} placeholder="Order ID, name or email" className="input w-full py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="order-from" className="mb-1 block text-xs text-muted">From</label>
          <input id="order-from" name="from" type="date" defaultValue={from} max={today} className="input py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="order-to" className="mb-1 block text-xs text-muted">To</label>
          <input id="order-to" name="to" type="date" defaultValue={to} max={today} className="input py-2 text-sm" />
        </div>
        <button className="btn-primary px-5 py-2">Apply</button>
      </form>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted">Dates:</span>
        {datePresets(today).map((r) => {
          const active = r.from === from && r.to === to;
          return (
            <Link
              key={r.label}
              href={href({ from: r.from, to: r.to, page: 1 })}
              aria-current={active ? "true" : undefined}
              className={`rounded-full border px-4 py-1.5 ${active ? "border-ink bg-ink text-paper" : "border-rule bg-white hover:border-ink"}`}
            >
              {r.label}
            </Link>
          );
        })}
        {(from || to) && (
          <Link href={href({ from: undefined, to: undefined, page: 1 })} className="px-2 py-1 underline underline-offset-4">
            Any date
          </Link>
        )}
      </div>

      <p className="text-sm text-muted" aria-live="polite">
        {total} {total === 1 ? "order" : "orders"}
        {rangeLabel && <> · {rangeLabel}</>}
      </p>
      <p className="text-sm">
        <a href={`/admin/orders/export${exportQuery}`} className="underline underline-offset-4" download>
          Download these orders as CSV
        </a>
        <span className="text-muted"> · opens in Excel or Google Sheets</span>
      </p>

      {orders.length === 0 ? (
        <p className="text-muted">No orders found.</p>
      ) : (
        <Table head={["Order ID", "Placed", "Customer", "Location", "Items", "Total", "Status"]}>
          {orders.map((o) => {
            const a = o.shippingAddress as { fullName?: string; state?: string; lga?: string | null };
            return (
              <tr key={o.id} className="hover:bg-wash/30">
                <Td>
                  <Link href={`/admin/orders/${o.orderNumber}`} className="font-semibold underline underline-offset-4">{o.orderNumber}</Link>
                  {o.needsAttention && <span className="ml-2 text-xs font-semibold text-pink-ink">● attention</span>}
                </Td>
                <Td className="whitespace-nowrap">{dateFmt.format(o.createdAt)}</Td>
                <Td>{a.fullName ?? o.customer.fullName}<span className="block text-xs text-muted">{o.email}</span></Td>
                <Td>{[a.lga, a.state].filter(Boolean).join(", ") || "-"}</Td>
                <Td>{o._count.items}</Td>
                <Td className="whitespace-nowrap">{formatNaira(o.total)}</Td>
                <Td><Badge value={o.status} label={STATUS_LABEL[o.status]} /></Td>
              </tr>
            );
          })}
        </Table>
      )}

      {total > PAGE_SIZE && (
        <nav aria-label="Pagination" className="flex items-center gap-4 text-sm">
          {page > 1 && <Link href={href({ page: page - 1 })} className="underline">← Newer</Link>}
          <span className="text-muted">Page {page} of {Math.ceil(total / PAGE_SIZE)}</span>
          {page * PAGE_SIZE < total && <Link href={href({ page: page + 1 })} className="underline">Older →</Link>}
        </nav>
      )}
    </div>
  );
}
