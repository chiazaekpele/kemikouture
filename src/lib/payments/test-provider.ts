import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { PaymentProvider, VerifiedPayment } from "./types";

// DEVELOPMENT ONLY. Simulates a hosted checkout at /dev/test-pay so the full
// order flow (redirect, signed webhook, server-side verify) can run without
// provider keys. Never enabled on a production deployment (see index.ts).

const SECRET = process.env.TEST_PAYMENT_SECRET ?? "local-test-payment-secret";

type Record = { amountKobo: number; status: VerifiedPayment["status"] };
const store = ((globalThis as { __testPayments?: Map<string, Record> }).__testPayments ??= new Map());

export function sign(body: string) {
  return createHmac("sha256", SECRET).update(body).digest("hex");
}

/** Called by the test checkout page when the tester picks an outcome. */
export function settleTestPayment(reference: string, outcome: "success" | "failed" | "abandoned") {
  const record = store.get(reference);
  if (!record) throw new Error("Unknown test payment");
  record.status = outcome;
  const body = JSON.stringify({
    id: randomUUID(),
    event: outcome === "success" ? "charge.success" : "charge.failed",
    reference,
    amount: record.amountKobo,
  });
  return { body, signature: sign(body) };
}

export function getTestPayment(reference: string) {
  return store.get(reference);
}

export const testProvider: PaymentProvider = {
  name: "test",

  async initialize({ reference, amountKobo, callbackUrl }) {
    store.set(reference, { amountKobo, status: "pending" });
    const qs = new URLSearchParams({ reference, callback: callbackUrl });
    return { redirectUrl: `/dev/test-pay?${qs}` };
  },

  async verify(reference) {
    const record = store.get(reference);
    return {
      reference,
      status: record?.status ?? "pending",
      amountKobo: record?.amountKobo ?? 0,
      currency: "NGN",
      channel: "test",
      raw: record ?? null,
    };
  },

  async refund({ reference }) {
    if (!store.get(reference)) throw new Error("Unknown test payment");
    return { providerReference: `test-refund-${randomUUID()}`, status: "succeeded" };
  },

  verifyWebhook(rawBody, headers) {
    const a = Buffer.from(headers.get("x-test-signature") ?? "", "hex");
    const b = Buffer.from(sign(rawBody), "hex");
    return a.length === b.length && timingSafeEqual(a, b);
  },

  parseWebhook(rawBody) {
    const body = JSON.parse(rawBody) as { id: string; event: string; reference: string };
    const type = body.event === "charge.success" ? "charge.success" : "charge.failed";
    return { eventId: body.id, type, reference: body.reference, raw: body };
  },
};
