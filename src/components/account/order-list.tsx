import Link from "next/link";
import { ProductImage } from "@/components/product/product-image";
import type { listOrders } from "@/lib/account/queries";
import { formatNaira } from "@/lib/money";
import { STATUS_LABEL } from "@/lib/orders/status";

const dateFmt = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "long", year: "numeric" });

export function OrderList({ orders }: { orders: Awaited<ReturnType<typeof listOrders>> }) {
  return (
    <ul className="divide-y divide-rule border-y border-rule">
      {orders.map((o) => (
        <li key={o.id}>
          <Link href={`/account/orders/${o.orderNumber}`} className="flex flex-wrap items-center gap-4 py-5 hover:bg-wash/40 f-sm:flex-nowrap">
            <div className="flex -space-x-6">
              {o.items.slice(0, 3).map((i, n) => (
                <div key={n} className="w-14 border-2 border-paper">
                  <ProductImage publicId={i.imageUrl ?? undefined} alt="" sizes="56px" />
                </div>
              ))}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-medium">{o.orderNumber}</p>
              <p className="text-sm text-muted">
                {dateFmt.format(o.createdAt)} · {o._count.items} {o._count.items === 1 ? "item" : "items"}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold">{STATUS_LABEL[o.status]}</p>
              <p className="text-sm">{formatNaira(o.total)}</p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
