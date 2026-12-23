import { describe, expect, it } from "vitest";
import { settleTestPayment, testProvider } from "@/lib/payments/test-provider";

describe("test payment provider", () => {
  it("accepts its own signed webhook and rejects a tampered one", async () => {
    await testProvider.initialize({ reference: "REF-1", amountKobo: 5_000_00, email: "a@b.c", callbackUrl: "/", metadata: {} });
    const { body, signature } = settleTestPayment("REF-1", "success");
    expect(testProvider.verifyWebhook(body, new Headers({ "x-test-signature": signature }))).toBe(true);
    expect(testProvider.verifyWebhook(body.replace("500000", "1"), new Headers({ "x-test-signature": signature }))).toBe(false);
    expect(testProvider.verifyWebhook(body, new Headers())).toBe(false);
  });

  it("reports the settled outcome on verify", async () => {
    await testProvider.initialize({ reference: "REF-2", amountKobo: 1_000_00, email: "a@b.c", callbackUrl: "/", metadata: {} });
    expect((await testProvider.verify("REF-2")).status).toBe("pending");
    settleTestPayment("REF-2", "failed");
    const verified = await testProvider.verify("REF-2");
    expect(verified.status).toBe("failed");
    expect(verified.amountKobo).toBe(1_000_00);
  });
});
