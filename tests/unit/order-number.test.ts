import { describe, expect, it } from "vitest";
import { generateOrderNumber, paymentReference } from "@/lib/orders/order-number";

describe("order numbers", () => {
  it("uses the KKyy-XXXXXX format without ambiguous characters", () => {
    for (let i = 0; i < 200; i++) {
      const n = generateOrderNumber(new Date("2026-11-13"));
      expect(n).toMatch(/^KK26-[0-9A-HJKMNP-TV-Z]{6}$/);
    }
  });

  it("derives a unique payment reference per attempt", () => {
    expect(paymentReference("KK26-ABC123")).toMatch(/^KK26-ABC123-[0-9A-Z]+$/);
  });
});
