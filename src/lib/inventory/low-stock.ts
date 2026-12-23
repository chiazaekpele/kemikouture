import "server-only";
import { db } from "@/lib/db";
import { enqueueNotice } from "@/lib/email/outbox";
import { getSiteSettings, ownerAlertEmail } from "@/lib/settings";

/**
 * Emails the owner when a sale takes a variant from above its alert level to
 * at or below it (PRD AD-12). Fires once per crossing, not on every later sale.
 */
export async function alertOnLowStock(sold: { variantId: string; quantity: number }[]) {
  if (sold.length === 0) return false;
  const [settings, to] = await Promise.all([getSiteSettings(), ownerAlertEmail()]);
  if (!settings.lowStockAlerts || !to) return false;

  const variants = await db.variant.findMany({
    where: { id: { in: sold.map((s) => s.variantId) } },
    include: { product: { select: { name: true } } },
  });
  const crossed = variants.filter((v) => {
    const qty = sold.find((s) => s.variantId === v.id)?.quantity ?? 0;
    const after = v.stockOnHand - v.stockReserved;
    return after <= v.lowStockThreshold && after + qty > v.lowStockThreshold;
  });
  if (crossed.length === 0) return false;
  await enqueueNotice(db, to, {
    kind: "owner-low-stock",
    items: crossed.map((v) => ({ name: v.product.name, sku: v.sku, available: v.stockOnHand - v.stockReserved })),
  });
  return true;
}
