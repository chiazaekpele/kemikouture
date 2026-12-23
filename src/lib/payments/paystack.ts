import { createHmac, timingSafeEqual } from "node:crypto";
import type { PaymentProvider, VerifiedPayment } from "./types";

// Paystack adapter. Untested against live keys until the founder confirms the
// provider (PRD O-4). Docs: https://paystack.com/docs/api/
const API = "https://api.paystack.co";

// PAYSTACK_SECRET_KEY is accepted too: it's the name Paystack's own docs use.
function secret() {
  const key = process.env.PAYMENT_SECRET_KEY || process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new Error("PAYMENT_SECRET_KEY (or PAYSTACK_SECRET_KEY) is not set");
  return key;
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${secret()}`, "Content-Type": "application/json", ...init?.headers },
    cache: "no-store",
  });
  const body = (await res.json()) as { status: boolean; message: string; data: T };
  if (!res.ok || !body.status) throw new Error(`Paystack ${path}: ${body.message}`);
  return body.data;
}

export const paystack: PaymentProvider = {
  name: "paystack",

  async initialize({ reference, amountKobo, email, callbackUrl, metadata }) {
    const data = await call<{ authorization_url: string }>("/transaction/initialize", {
      method: "POST",
      body: JSON.stringify({
        reference,
        amount: amountKobo,
        email,
        currency: "NGN",
        callback_url: callbackUrl,
        channels: ["card", "bank", "bank_transfer", "ussd"],
        metadata,
      }),
    });
    return { redirectUrl: data.authorization_url };
  },

  async verify(reference) {
    const data = await call<{ status: string; amount: number; currency: string; channel: string }>(
      `/transaction/verify/${encodeURIComponent(reference)}`,
    );
    const status: VerifiedPayment["status"] =
      data.status === "success" ? "success"
      : data.status === "failed" ? "failed"
      : data.status === "abandoned" ? "abandoned"
      : "pending";
    return { reference, status, amountKobo: data.amount, currency: data.currency, channel: data.channel, raw: data };
  },

  async refund({ reference, amountKobo, reason }) {
    const data = await call<{ id: number; status: string }>("/refund", {
      method: "POST",
      body: JSON.stringify({ transaction: reference, ...(amountKobo ? { amount: amountKobo } : {}), merchant_note: reason }),
    });
    const status = data.status === "processed" ? "succeeded" : data.status === "failed" ? "failed" : "pending";
    return { providerReference: String(data.id), status };
  },

  verifyWebhook(rawBody, headers) {
    const signature = headers.get("x-paystack-signature") ?? "";
    const expected = createHmac("sha512", secret()).update(rawBody).digest("hex");
    const a = Buffer.from(signature, "hex");
    const b = Buffer.from(expected, "hex");
    return a.length === b.length && timingSafeEqual(a, b);
  },

  parseWebhook(rawBody) {
    const body = JSON.parse(rawBody) as { event: string; data: { id: number; reference?: string; transaction_reference?: string } };
    const types = { "charge.success": "charge.success", "charge.failed": "charge.failed", "refund.processed": "refund.processed", "refund.failed": "refund.failed" } as const;
    const type = types[body.event as keyof typeof types] ?? "other";
    // For refund events, `reference` is the refund id we stored as providerReference.
    const reference = type.startsWith("refund.") ? String(body.data.id) : body.data.reference;
    return { eventId: `${body.event}:${body.data.id}`, type, reference, raw: body };
  },
};
