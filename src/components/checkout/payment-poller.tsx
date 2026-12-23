"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { checkPaymentStatus } from "@/lib/orders/confirmation-actions";

export function PaymentPoller({ reference }: { reference: string }) {
  const router = useRouter();
  const tries = useRef(0);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    let stopped = false;
    async function tick() {
      if (stopped) return;
      tries.current++;
      const { status } = await checkPaymentStatus(reference).catch(() => ({ status: "PENDING_PAYMENT" as const }));
      if (status !== "PENDING_PAYMENT") {
        router.refresh();
        return;
      }
      if (tries.current >= 10) setSlow(true);
      setTimeout(tick, tries.current < 10 ? 3000 : 10000);
    }
    const t = setTimeout(tick, 1500);
    return () => {
      stopped = true;
      clearTimeout(t);
    };
  }, [reference, router]);

  return (
    <div className="mt-10 text-center" aria-live="polite">
      <div className="mx-auto size-10 animate-spin rounded-full border-2 border-rule border-t-body" aria-hidden />
      <p className="title-card mt-6">Confirming your payment…</p>
      <p className="mt-2 text-sm text-muted">
        {slow
          ? "This is taking longer than usual. You can leave this page; we’ll email you as soon as it’s confirmed."
          : "This usually takes a few seconds. Please don’t pay again."}
      </p>
    </div>
  );
}
