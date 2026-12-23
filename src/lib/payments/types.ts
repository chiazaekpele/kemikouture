// Provider-agnostic payment interface (TRD §7.2). Kemikouture takes manual
// bank transfers (transfer.ts); all provider-specific code lives behind this.

export type ProviderName = "paystack" | "transfer" | "test";

export type VerifiedPayment = {
  reference: string;
  status: "success" | "failed" | "abandoned" | "pending";
  amountKobo: number;
  currency: string;
  channel?: string;
  raw: unknown;
};

export type NormalisedPaymentEvent = {
  eventId: string;
  type: "charge.success" | "charge.failed" | "refund.processed" | "refund.failed" | "other";
  reference?: string;
  raw: unknown;
};

export interface PaymentProvider {
  name: ProviderName;
  initialize(input: {
    reference: string;
    amountKobo: number;
    email: string;
    callbackUrl: string;
    metadata: Record<string, string>;
  }): Promise<{ redirectUrl: string }>;
  /** Server-to-server lookup. The only thing that can mark an order paid. */
  verify(reference: string): Promise<VerifiedPayment>;
  verifyWebhook(rawBody: string, headers: Headers): boolean;
  /** Full refund when amountKobo is omitted. Providers may settle refunds later via webhook. */
  refund(input: { reference: string; amountKobo?: number; reason?: string }): Promise<RefundResult>;
  parseWebhook(rawBody: string): NormalisedPaymentEvent;
}

export type RefundResult = {
  providerReference: string;
  status: "pending" | "succeeded" | "failed";
};
