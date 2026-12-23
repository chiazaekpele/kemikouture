import { connection } from "next/server";
import { isAuthorisedCron } from "@/lib/cron";
import { db } from "@/lib/db";
import { reconcileOrder } from "@/lib/orders/service";

// Daily (vercel.json), as a backstop to releaseExpiredHolds: check every unpaid order with the payment provider, marking
// paid ones and cancelling those whose reservation expired (TRD §7.5).
export async function GET(request: Request) {
  await connection();
  if (!isAuthorisedCron(request)) return new Response("Unauthorized", { status: 401 });

  const expired = await db.order.findMany({
    where: { status: "PENDING_PAYMENT", createdAt: { lt: new Date(Date.now() - 60_000) } },
    select: { id: true },
    take: 100,
  });
  let failed = 0;
  for (const order of expired) {
    try {
      await reconcileOrder(order.id);
    } catch (err) {
      failed++;
      console.error("reconcile failed", order.id, err);
    }
  }
  return Response.json({ checked: expired.length, failed });
}
