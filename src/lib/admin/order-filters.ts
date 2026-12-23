import type { OrderStatus } from "@/generated/prisma/enums";

export const ORDER_FILTERS: (OrderStatus | "ALL")[] = ["ALL", "PAID", "PROCESSING", "DISPATCHED", "DELIVERED", "CANCELLED", "PENDING_PAYMENT"];

// Order dates are filtered by the shop's day, in Lagos time (UTC+1, no daylight saving).
const LAGOS_OFFSET = "+01:00";
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const validDay = (v: unknown): v is string => typeof v === "string" && DAY.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00${LAGOS_OFFSET}`));

/** Today's date in Lagos as YYYY-MM-DD. */
export const lagosToday = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

/** Shifts a YYYY-MM-DD date by whole days or months. */
export function shiftDay(day: string, { days = 0, months = 0 }: { days?: number; months?: number }) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months, d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export type DateRange = { from?: string; to?: string };

/** Reads `from`/`to` (YYYY-MM-DD) from the URL, dropping bad values and putting them in order. */
export function parseDateRange(from: unknown, to: unknown): DateRange {
  const f = validDay(from) ? from : undefined;
  const t = validDay(to) ? to : undefined;
  return f && t && f > t ? { from: t, to: f } : { from: f, to: t };
}

function createdAtFilter({ from, to }: DateRange) {
  if (!from && !to) return {};
  return {
    createdAt: {
      ...(from ? { gte: new Date(`${from}T00:00:00${LAGOS_OFFSET}`) } : {}),
      // Up to the end of the `to` day.
      ...(to ? { lt: new Date(`${shiftDay(to, { days: 1 })}T00:00:00${LAGOS_OFFSET}`) } : {}),
    },
  };
}

/** Orders matching a status filter, a date range and a search on order number, email or customer name. */
export function ordersWhere(status: OrderStatus | "ALL" | null, search: string, range: DateRange = {}) {
  const s = status && ORDER_FILTERS.includes(status) ? status : "ALL";
  const q = search.trim().slice(0, 80);
  return {
    // "All" hides checkouts that were abandoned before payment.
    ...(s !== "ALL" ? { status: s } : { NOT: { status: "CANCELLED" as const, paidAt: null } }),
    ...createdAtFilter(range),
    ...(q
      ? {
          OR: [
            { orderNumber: { contains: q.toUpperCase() } },
            { email: { contains: q, mode: "insensitive" as const } },
            { customer: { fullName: { contains: q, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };
}
