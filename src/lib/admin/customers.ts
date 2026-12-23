import "server-only";
import type { OrderStatus } from "@/generated/prisma/enums";
import { db } from "@/lib/db";

// Customers and what they have spent. Lifetime spend counts orders that were
// paid and not cancelled; unpaid or abandoned checkouts don't count.

export const SPEND_STATUSES: OrderStatus[] = ["PAID", "PROCESSING", "DISPATCHED", "DELIVERED"];

export type CustomerRow = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  state: string;
  lga: string;
  createdAt: Date;
  orders: number;
  spent: number;
  lastOrderAt: Date | null;
};

/** Real customers: not deleted, and not the owner's own staff login. */
async function customerWhere(q: string) {
  const staff = await db.staffMember.findMany({ select: { authUserId: true } });
  return {
    authUserId: { notIn: staff.map((s) => s.authUserId), not: { startsWith: "deleted:" } },
    ...(q
      ? {
          OR: [
            { fullName: { contains: q, mode: "insensitive" as const } },
            { email: { contains: q, mode: "insensitive" as const } },
            { phone: { contains: q } },
          ],
        }
      : {}),
  };
}

export async function listCustomers({ q = "", sort = "spent" }: { q?: string; sort?: "spent" | "newest" }): Promise<CustomerRow[]> {
  const customers = await db.customer.findMany({
    where: await customerWhere(q),
    select: { id: true, fullName: true, email: true, phone: true, state: true, lga: true, createdAt: true },
  });
  const stats = await db.order.groupBy({
    by: ["customerId"],
    where: { customerId: { in: customers.map((c) => c.id) }, status: { in: SPEND_STATUSES } },
    _sum: { total: true },
    _count: { _all: true },
    _max: { createdAt: true },
  });
  const byId = new Map(stats.map((s) => [s.customerId, s]));
  const rows = customers.map((c) => {
    const s = byId.get(c.id);
    return { ...c, orders: s?._count._all ?? 0, spent: s?._sum.total ?? 0, lastOrderAt: s?._max.createdAt ?? null };
  });
  return rows.sort((a, b) =>
    sort === "newest" ? b.createdAt.getTime() - a.createdAt.getTime() : b.spent - a.spent || b.createdAt.getTime() - a.createdAt.getTime(),
  );
}

export async function getCustomer(id: string) {
  const customer = await db.customer.findUnique({
    where: { id },
    include: {
      addresses: { orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }] },
      orders: {
        orderBy: { createdAt: "desc" },
        select: { id: true, orderNumber: true, status: true, total: true, createdAt: true, _count: { select: { items: true } } },
      },
    },
  });
  if (!customer || customer.authUserId.startsWith("deleted:")) return null;
  const counted = customer.orders.filter((o) => SPEND_STATUSES.includes(o.status));
  return {
    customer,
    spent: counted.reduce((sum, o) => sum + o.total, 0),
    paidOrders: counted.length,
  };
}
