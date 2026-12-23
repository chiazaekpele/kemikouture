import type { PaymentProvider } from "./types";

// Manual bank transfer. The customer pays into the owner's account and sends
// the transfer reference and a receipt screenshot; the owner checks her bank
// app and confirms or rejects the order in Admin → Orders. Nothing online can
// verify the payment, so verify() always answers "pending" and only the
// owner's confirmation marks an order paid (lib/orders/transfer.ts).
export const transfer: PaymentProvider = {
  name: "transfer",
  async initialize({ callbackUrl }) {
    // The bank details and receipt form are on our own confirmation page.
    return { redirectUrl: callbackUrl };
  },
  async verify(reference) {
    return { reference, status: "pending", amountKobo: 0, currency: "NGN", raw: null };
  },
  verifyWebhook() {
    return false;
  },
  parseWebhook() {
    return { eventId: "", type: "other", raw: null };
  },
  async refund({ reference }) {
    // The owner sends the money back herself; this records that she did.
    return { providerReference: `manual-${reference}-${Date.now()}`, status: "succeeded" };
  },
};
