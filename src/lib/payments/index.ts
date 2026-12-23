import "server-only";
import { paystack } from "./paystack";
import { testProvider } from "./test-provider";
import type { PaymentProvider } from "./types";

export function testPaymentsEnabled() {
  return process.env.PAYMENT_PROVIDER === "test" && process.env.VERCEL_ENV !== "production";
}

export function getPaymentProvider(): PaymentProvider {
  switch (process.env.PAYMENT_PROVIDER) {
    case "paystack":
      return paystack;
    case "test":
      if (!testPaymentsEnabled()) throw new Error("Test payments are disabled in production");
      return testProvider;
    default:
      throw new Error("PAYMENT_PROVIDER is not configured");
  }
}

export function getProviderByName(name: string): PaymentProvider | null {
  const active = getPaymentProvider();
  return active.name === name ? active : null;
}
