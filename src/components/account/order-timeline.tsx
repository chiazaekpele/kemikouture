import type { OrderStatus } from "@/generated/prisma/enums";
import { JOURNEY, STATUS_LABEL } from "@/lib/orders/status";

const dateFmt = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

type Props = {
  status: OrderStatus;
  events: { toStatus: OrderStatus | null; createdAt: Date }[];
};

/** Processing → Confirmed → In transit → Delivered, with the time each step happened. */
export function OrderTimeline({ status, events }: Props) {
  if (status === "CANCELLED") {
    return <p className="bg-wash p-4 text-sm rounded-none">This order was cancelled. If you were charged, your refund is handled by our team.</p>;
  }
  const reached = JOURNEY.indexOf(status);
  const when = (s: OrderStatus) => {
    const e = [...events].reverse().find((ev) => ev.toStatus === s);
    return e ? dateFmt.format(e.createdAt) : null;
  };
  return (
    <ol className="grid gap-0 f-sm:grid-cols-4">
      {JOURNEY.map((step, i) => {
        const done = i <= reached;
        return (
          <li key={step} className="relative flex gap-4 pb-6 f-sm:flex-col f-sm:gap-3 f-sm:pb-0 f-sm:pr-4">
            {i < JOURNEY.length - 1 && (
              <span aria-hidden className={`absolute left-[9px] top-5 h-full w-0.5 f-sm:left-5 f-sm:top-[9px] f-sm:h-0.5 f-sm:w-full ${i < reached ? "bg-ink" : "bg-rule"}`} />
            )}
            <span aria-hidden className={`relative z-10 mt-0.5 size-5 shrink-0 rounded-full border-2 ${done ? "border-ink bg-ink" : "border-rule bg-paper"}`} />
            <div>
              <p className={`text-sm font-semibold ${done ? "" : "text-muted"}`}>
                {STATUS_LABEL[step]}
                <span className="sr-only">{done ? " (done)" : " (not yet)"}</span>
              </p>
              {done && when(step) && <p className="text-xs text-muted">{when(step)}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
