import { site } from "@/lib/site";
import { esc, wrap } from "./templates";

// Non-order emails: contact messages, feedback requests, low-stock alerts.

export type NoticeTemplate = "owner-contact-message" | "feedback-request" | "owner-low-stock";

export type NoticePayload =
  | { kind: "owner-contact-message"; name: string; email: string; phone?: string | null; subject?: string | null; message: string; orderRef?: string | null }
  | { kind: "feedback-request"; customerName: string; orderNumber: string; url: string }
  | { kind: "owner-low-stock"; items: { name: string; sku: string; available: number }[] };

export const NOTICE_TEMPLATES: NoticeTemplate[] = ["owner-contact-message", "feedback-request", "owner-low-stock"];

export function renderNotice(p: NoticePayload): { subject: string; html: string; replyTo?: string } {
  switch (p.kind) {
    case "owner-contact-message":
      return {
        subject: `New message: ${p.subject || "Contact form"} from ${p.name}`,
        replyTo: p.email,
        html: wrap(
          `Message from ${esc(p.name)}`,
          `<p><a href="mailto:${esc(p.email)}" style="color:#4b010e">${esc(p.email)}</a>${p.phone ? ` · ${esc(p.phone)}` : ""}${p.orderRef ? ` · Order ${esc(p.orderRef)}` : ""}</p>
<p style="white-space:pre-line">${esc(p.message)}</p>
<p><a href="${site.url}/admin/messages" style="color:#4b010e">Open messages</a></p>`,
        ),
      };
    case "feedback-request":
      return {
        subject: `How was your ${site.name} order?`,
        html: wrap(
          `How did we do, ${esc(p.customerName)}?`,
          `<p>Thank you for shopping with us. We’d love to hear about your experience with order <strong>${esc(p.orderNumber)}</strong>. It takes about a minute.</p>
<p style="margin:24px 0"><a href="${esc(p.url)}" style="background:#4b010e;color:#faf6f0;padding:12px 24px;text-decoration:none;display:inline-block">Share your feedback</a></p>
<p style="font-size:13px;color:#8c7462">Your answers help us improve. This link is just for you and works once.</p>`,
        ),
      };
    case "owner-low-stock":
      return {
        subject: `Low stock: ${p.items.length} ${p.items.length === 1 ? "item" : "items"}`,
        html: wrap(
          "Running low",
          `<ul>${p.items.map((i) => `<li>${esc(i.name)} (<code>${esc(i.sku)}</code>): ${i.available === 0 ? "<strong>sold out</strong>" : `${i.available} left`}</li>`).join("")}</ul>
<p><a href="${site.url}/admin/inventory?low=1" style="color:#4b010e">Open inventory</a></p>`,
        ),
      };
  }
}
