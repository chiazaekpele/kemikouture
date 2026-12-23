import { Suspense } from "react";
import { PageHeader, Table, Td } from "@/components/admin/ui";
import { requireOwner } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { describeDevice } from "@/lib/device";

export const metadata = { title: "Site health" };

const dateFmt = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" });
const weekAgo = () => new Date(Date.now() - 7 * 86_400_000);
const KIND = { boot: "Didn’t load", error: "Error" } as const;

export default function HealthPage() {
  return (
    <>
      <PageHeader title="Site health" />
      <p className="-mt-4 mb-8 max-w-2xl text-sm text-muted">
        Problems shoppers’ phones and browsers ran into on the shop, reported automatically. “Didn’t load” means the shop never finished
        starting on that device, so the customer couldn’t browse or buy. Kept for 30 days.
      </p>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Reports />
      </Suspense>
    </>
  );
}

async function Reports() {
  await requireOwner();
  const [reports, counts] = await Promise.all([
    db.clientReport.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
    db.clientReport.groupBy({ by: ["kind"], where: { createdAt: { gte: weekAgo() } }, _count: true }),
  ]);
  const count = (k: string) => counts.find((c) => c.kind === k)?._count ?? 0;

  return (
    <div className="space-y-6">
      <p className="text-sm">
        Last 7 days: <strong>{count("boot")}</strong> didn’t load · <strong>{count("error")}</strong> {count("error") === 1 ? "error" : "errors"}
      </p>
      {reports.length === 0 ? (
        <p className="text-muted">No problems reported. The shop has worked on every device that visited.</p>
      ) : (
        <Table head={["When", "What", "Phone and browser", "Page", "Details"]}>
          {reports.map((r) => (
            <tr key={r.id}>
              <Td className="whitespace-nowrap">{dateFmt.format(r.createdAt)}</Td>
              <Td className={r.kind === "boot" ? "font-semibold text-pink-ink" : ""}>{KIND[r.kind as keyof typeof KIND] ?? r.kind}</Td>
              <Td>{describeDevice(r.userAgent)}</Td>
              <Td className="break-all">{r.page}</Td>
              <Td className="max-w-sm break-words text-xs text-muted">{r.message}</Td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
