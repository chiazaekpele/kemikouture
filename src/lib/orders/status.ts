import type { OrderStatus } from "@/generated/prisma/enums";

// The founder's order journey (10 Dec 2026): Processing → Confirmed → In
// transit → Delivered. A paid order starts at "Processing"; the owner moves it
// on from Admin → Orders. The enum names predate these labels.
export const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "Awaiting payment",
  PAID: "Processing",
  PROCESSING: "Confirmed",
  DISPATCHED: "In transit",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

/** The customer-facing journey shown on the tracking timeline (PRD A-6). */
export const JOURNEY: OrderStatus[] = ["PAID", "PROCESSING", "DISPATCHED", "DELIVERED"];
