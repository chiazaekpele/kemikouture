import type { OrderStatus } from "@/generated/prisma/enums";
import { requireOwner } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { ordersWhere, parseDateRange } from "@/lib/admin/order-filters";
import type { ShippingAddress } from "@/lib/orders/service";
import { STATUS_LABEL } from "@/lib/orders/status";

// Orders as a CSV file for Excel or Google Sheets, using the same status
// filter, date range and search as the Orders page.

const csvCell = (v: string | number | null | undefined) => {
  const s = v == null ? "" : String(v);
  // Quote everything; a leading = + - @ is neutralised so spreadsheets don't run it as a formula.
  return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};
const naira = (kobo: number) => (kobo / 100).toFixed(2);
// Lagos time, as "2026-12-21 09:00", so dates match the Orders page.
const lagosTime = (d: Date) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(d);

export async function GET(request: Request) {
  await requireOwner();
  const params = new URL(request.url).searchParams;
  const orders = await db.order.findMany({
    where: ordersWhere(params.get("status") as OrderStatus | "ALL" | null, params.get("q") ?? "", parseDateRange(params.get("from"), params.get("to"))),
    orderBy: { createdAt: "desc" },
    include: { customer: { select: { fullName: true } }, items: { select: { productName: true, variantLabel: true, quantity: true } } },
  });

  const head = ["Order ID", "Date", "Customer name", "Email", "Phone", "State", "LGA", "Address", "Items", "Subtotal (NGN)", "Delivery (NGN)", "Total (NGN)", "Status"];
  const rows = orders.map((o) => {
    const a = o.shippingAddress as Partial<ShippingAddress>;
    return [
      o.orderNumber,
      lagosTime(o.createdAt),
      a.fullName ?? o.customer.fullName,
      o.email,
      o.phone,
      a.state,
      a.lga,
      [a.line1, a.line2, a.landmark].filter(Boolean).join(", "),
      o.items.map((i) => `${i.quantity} × ${i.productName}${i.variantLabel ? ` (${i.variantLabel})` : ""}`).join("; "),
      naira(o.subtotal),
      naira(o.deliveryFee),
      naira(o.total),
      STATUS_LABEL[o.status],
    ];
  });
  const csv = "﻿" + [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
  const date = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="kemikouture-orders-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
