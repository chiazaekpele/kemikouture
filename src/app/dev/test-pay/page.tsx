import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formatNaira } from "@/lib/money";
import { testPaymentsEnabled } from "@/lib/payments";
import { getTestPayment } from "@/lib/payments/test-provider";
import { settle } from "./actions";

export const metadata: Metadata = { title: "Test payment", robots: { index: false } };

// DEVELOPMENT ONLY stand-in for the provider's hosted checkout page.
export default function TestPayPage(props: PageProps<"/dev/test-pay">) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-ink p-4 text-paper">
      <Suspense>
        <TestPay searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function TestPay({ searchParams }: Pick<PageProps<"/dev/test-pay">, "searchParams">) {
  if (!testPaymentsEnabled()) notFound();
  const sp = await searchParams;
  const reference = String(sp.reference ?? "");
  const callback = String(sp.callback ?? "/cart");
  const payment = getTestPayment(reference);
  if (!payment) notFound();

  return (
    <div className="w-full max-w-sm bg-paper p-8 text-body">
      <p className="label text-pink-ink">Test mode · no real money</p>
      <h1 className="mt-3 font-display text-3xl">Simulated payment</h1>
      <p className="mt-4 text-sm text-muted">Reference {reference}</p>
      <p className="mt-2 text-2xl">{formatNaira(payment.amountKobo)}</p>
      <form action={settle} className="mt-8 grid gap-3">
        <input type="hidden" name="reference" value={reference} />
        <input type="hidden" name="callback" value={callback} />
        <button name="outcome" value="success" className="btn-primary">Pay successfully</button>
        <button name="outcome" value="failed" className="btn-secondary">Card declined</button>
        <button name="outcome" value="abandoned" className="text-sm text-muted underline underline-offset-4">Cancel and go back</button>
      </form>
    </div>
  );
}
