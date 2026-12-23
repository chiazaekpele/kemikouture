import "server-only";
import { db } from "@/lib/db";

// Every query takes the signed-in customer's id; nothing accepts a customer id
// from the client (TRD §8.2).

export async function listOrders(customerId: string, limit?: number) {
  return db.order.findMany({
    // Unpaid attempts are not orders from the customer's point of view.
    where: { customerId, NOT: { status: "CANCELLED", paidAt: null } },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      orderNumber: true,
      status: true,
      total: true,
      createdAt: true,
      items: { select: { productName: true, quantity: true, imageUrl: true }, take: 4 },
      _count: { select: { items: true } },
    },
  });
}

export async function getOrder(customerId: string, orderNumber: string) {
  const order = await db.order.findFirst({
    where: { customerId, orderNumber },
    include: {
      items: true,
      events: { orderBy: { createdAt: "asc" } },
      payments: { orderBy: { createdAt: "desc" }, take: 1, select: { reference: true, provider: true, submittedAt: true } },
    },
  });
  // Abandoned payment attempts are hidden; everything else is shown.
  if (!order || (order.status === "CANCELLED" && !order.paidAt)) return null;
  return order;
}

export async function listAddresses(customerId: string) {
  return db.address.findMany({
    where: { customerId },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
  });
}

export async function listSavedProductIds(customerId: string) {
  const items = await db.wishlistItem.findMany({
    where: { customerId },
    orderBy: { createdAt: "desc" },
    select: { productId: true },
  });
  return items.map((i) => i.productId);
}

export async function isSaved(customerId: string, productId: string) {
  const item = await db.wishlistItem.findUnique({
    where: { customerId_productId: { customerId, productId } },
    select: { productId: true },
  });
  return Boolean(item);
}
