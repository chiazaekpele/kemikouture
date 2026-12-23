import { site } from "@/lib/site";
import { esc, wrap } from "./templates";

// Non-order emails: feedback requests and low-stock alerts.

export type NoticeTemplate = "feedback-request" | "owner-low-stock";

export type NoticePayload =
  | { kind: "feedback-request"; customerName: string; orderNumber: string; url: string }
  | { kind: "owner-low-stock"; items: { name: string; sku: string; available: number }[] };

export const NOTICE_TEMPLATES: NoticeTemplate[] = ["feedback-request", "owner-low-stock"];

export function renderNotice(p: NoticePayload): { subject: string; html: string; replyTo?: string } {
  switch (p.kind) {
    case "feedback-request":
      return {
        subject: `How was your ${site.name} order?`,
        html: wrap(
          `How did we do, ${esc(p.customerName)}?`,
          `<p>Thank you for shopping with us. We’d love to hear about your experience with order <strong>${esc(p.orderNumber)}</strong>. It takes about a minute.</p>
<p style="margin:24px 0"><a href="${esc(p.url)}" style="background:#b0157a;color:#ffffff;padding:12px 24px;text-decoration:none;display:inline-block">Share your feedback</a></p>
<p style="font-size:13px;color:#5d5660">Your answers help us improve. This link is just for you and works once.</p>`,
        ),
      };
    case "owner-low-stock":
      return {
        subject: `Low stock: ${p.items.length} ${p.items.length === 1 ? "item" : "items"}`,
        html: wrap(
          "Running low",
          `<ul>${p.items.map((i) => `<li>${esc(i.name)} (<code>${esc(i.sku)}</code>): ${i.available === 0 ? "<strong>sold out</strong>" : `${i.available} left`}</li>`).join("")}</ul>
<p><a href="${site.url}/admin/inventory?low=1" style="color:#b0157a">Open inventory</a></p>`,
        ),
      };
  }
}
