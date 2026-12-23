"use server";

import { redirect } from "next/navigation";
import { testPaymentsEnabled } from "@/lib/payments";
import { settleTestPayment } from "@/lib/payments/test-provider";
import { safeRedirect } from "@/components/auth/safe-redirect";
import { site } from "@/lib/site";

// Simulates the provider: records the outcome, then delivers a signed webhook
// to our own endpoint exactly as a real provider would.
export async function settle(formData: FormData) {
  if (!testPaymentsEnabled()) throw new Error("Test payments are disabled");
  const reference = String(formData.get("reference"));
  const outcome = String(formData.get("outcome")) as "success" | "failed" | "abandoned";
  const callback = String(formData.get("callback"));

  if (outcome !== "abandoned") {
    const { body, signature } = settleTestPayment(reference, outcome);
    await fetch(`${site.url}/api/webhooks/payments/test`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-test-signature": signature },
      body,
    });
  } else {
    settleTestPayment(reference, "abandoned");
  }
  const path = callback.startsWith(site.url) ? callback.slice(site.url.length) : callback;
  redirect(safeRedirect(path, "/cart"));
}
