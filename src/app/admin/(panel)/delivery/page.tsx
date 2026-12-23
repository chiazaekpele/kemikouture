import { Suspense } from "react";
import { ZoneForm } from "@/components/admin/catalogue-forms";
import { AreaPrices } from "@/components/admin/delivery-forms";
import { Card, PageHeader } from "@/components/admin/ui";
import { requireOwner } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatNaira } from "@/lib/money";
import { LAGOS_LGAS, NIGERIAN_STATES } from "@/lib/nigeria";

export const metadata = { title: "Delivery" };

export default function DeliveryPage() {
  return (
    <>
      <PageHeader title="Delivery" />
      <Suspense fallback={<p className="text-muted">Loading…</p>}><Zones /></Suspense>
    </>
  );
}

async function Zones() {
  await requireOwner();
  const zones = await db.deliveryZone.findMany({ orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }] });
  const byArea = new Map(zones.filter((z) => z.area).map((z) => [z.area!, z]));
  const row = (area: string, name: string, hint?: string) => {
    const z = byArea.get(area);
    return { name, hint, fee: z?.isActive ? z.fee : null, eta: z?.etaText ?? "" };
  };
  const others = zones.filter((z) => !z.area);

  return (
    <div className="space-y-8">
      <p className="max-w-2xl text-sm text-muted">
        Set what delivery costs to each area. At checkout, customers in Lagos pick their local government area and see its price;
        customers elsewhere see their state’s price. Leave a price empty to stop delivering there.
      </p>

      <Card title="Lagos, by local government area">
        <AreaPrices kind="lga" etaPlaceholder="1-3 working days" rows={LAGOS_LGAS.map((l) => row(`lga:${l.name}`, l.name, l.areas))} />
      </Card>

      <Card title="Outside Lagos, by state">
        <AreaPrices
          kind="state"
          etaPlaceholder="3-7 working days"
          rows={NIGERIAN_STATES.filter((s) => s !== "Lagos").map((s) => row(`state:${s}`, s))}
        />
      </Card>

      <Card title="Other options (pickup, express…)">
        <p className="mb-4 text-sm text-muted">Extra choices shown alongside the area price, such as store pickup or express delivery.</p>
        {others.length > 0 && (
          <ul className="mb-6 space-y-4">
            {others.map((z) => (
              <li key={z.id} className={`rounded-none border border-rule bg-white p-4 ${z.isActive ? "" : "opacity-70"}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <p className="font-semibold">{z.name}</p>
                  <p className="text-sm">{formatNaira(z.fee)} · {z.etaText}{z.isActive ? "" : " · not offered"}</p>
                </div>
                <p className="mt-1 text-xs text-muted">{z.isPickup ? "Pickup, all states" : `${z.states.length} states: ${z.states.slice(0, 6).join(", ")}${z.states.length > 6 ? "…" : ""}`}</p>
                <details className="mt-3">
                  <summary className="cursor-pointer text-sm underline underline-offset-4">Edit</summary>
                  <div className="mt-4"><ZoneForm zone={z} /></div>
                </details>
              </li>
            ))}
          </ul>
        )}
        <details>
          <summary className="cursor-pointer text-sm font-semibold">Add another option</summary>
          <div className="mt-4"><ZoneForm /></div>
        </details>
      </Card>
    </div>
  );
}
