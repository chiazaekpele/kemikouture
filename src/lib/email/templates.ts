import { formatNaira } from "@/lib/money";
import { site } from "@/lib/site";

// Plain, inline-styled HTML emails. Branding is refined once the identity is set (PRD O-1).

export type OrderEmailPayload = {
  orderNumber: string;
  customerName: string;
  items: { name: string; variantLabel: string; quantity: number; lineTotal: number }[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  deliveryName: string;
  address: string;
  needsAttention?: string | null;
  courierName?: string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
  refundAmount?: number;
};

export type TemplateName =
  | "order-confirmation"
  | "owner-new-order"
  | "order-confirmed"
  | "order-dispatched"
  | "order-delivered"
  | "refund-issued";

export const wrap = (title: string, body: string) => `<!doctype html><html><body style="margin:0;background:#ffffff;font-family:Arial,Helvetica,sans-serif;color:#0a0a0a">
<div style="max-width:560px;margin:0 auto;padding:32px 24px">
<p style="margin:0 0 24px"><img src="${site.url}/brand/badge.png" width="64" height="64" alt="${site.name}" style="display:block;border:0;color:#0a0a0a;font-family:Georgia,serif;font-size:24px;font-weight:bold"></p>
<h1 style="font-family:Arial,Helvetica,sans-serif;font-size:22px;font-weight:bold;margin:0 0 16px">${title}</h1>
${body}
<p style="margin-top:32px;font-size:12px;color:#5d5660">${site.name} · ${site.url}</p>
</div></body></html>`;

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function itemsTable(p: OrderEmailPayload) {
  const rows = p.items
    .map((i) => `<tr><td style="padding:8px 0;border-bottom:1px solid #f0b4d4">${esc(i.name)}<br><span style="color:#5d5660;font-size:13px">${esc(i.variantLabel)} × ${i.quantity}</span></td><td style="padding:8px 0;border-bottom:1px solid #f0b4d4;text-align:right">${formatNaira(i.lineTotal)}</td></tr>`)
    .join("");
  return `<table style="width:100%;border-collapse:collapse;font-size:14px">${rows}
<tr><td style="padding:8px 0">Subtotal</td><td style="text-align:right">${formatNaira(p.subtotal)}</td></tr>
<tr><td style="padding:4px 0">Delivery (${esc(p.deliveryName)})</td><td style="text-align:right">${formatNaira(p.deliveryFee)}</td></tr>
<tr><td style="padding:8px 0;font-weight:bold">Total</td><td style="text-align:right;font-weight:bold">${formatNaira(p.total)}</td></tr></table>`;
}

export function renderTemplate(name: TemplateName, p: OrderEmailPayload): { subject: string; html: string } {
  switch (name) {
    case "order-confirmation":
      return {
        subject: `Your ${site.name} order ${p.orderNumber} is confirmed`,
        html: wrap(
          `Thank you, ${esc(p.customerName)}.`,
          `<p>We’ve received your payment and order <strong>${p.orderNumber}</strong>. We’ll email you when it’s on its way.</p>
${itemsTable(p)}
<p style="margin-top:16px;font-size:14px"><strong>Delivering to</strong><br>${esc(p.address)}</p>
<p><a href="${site.url}/account/orders/${p.orderNumber}" style="color:#b0157a">Track your order</a></p>`,
        ),
      };
    case "order-confirmed":
      return {
        subject: `Your ${site.name} order ${p.orderNumber} is confirmed and being prepared`,
        html: wrap(
          `Your order is confirmed, ${esc(p.customerName)}.`,
          `<p>We’ve checked order <strong>${p.orderNumber}</strong> and are getting it ready. We’ll email you again when it’s in transit.</p>
<p><a href="${site.url}/account/orders/${p.orderNumber}" style="color:#b0157a">View your order</a></p>`,
        ),
      };
    case "order-dispatched":
      return {
        subject: `Your ${site.name} order ${p.orderNumber} is on its way`,
        html: wrap(
          `It’s on its way, ${esc(p.customerName)}.`,
          `<p>Order <strong>${p.orderNumber}</strong> is in transit.</p>
${p.courierName ? `<p>Courier: <strong>${esc(p.courierName)}</strong>${p.trackingNumber ? ` · Tracking number <strong>${esc(p.trackingNumber)}</strong>` : ""}</p>` : ""}
${p.trackingUrl?.startsWith("https://") ? `<p><a href="${esc(p.trackingUrl)}" style="color:#b0157a">Track with the courier</a></p>` : ""}
<p><a href="${site.url}/account/orders/${p.orderNumber}" style="color:#b0157a">View your order</a></p>`,
        ),
      };
    case "order-delivered":
      return {
        subject: `Your ${site.name} order ${p.orderNumber} has been delivered`,
        html: wrap(
          `Delivered. Enjoy, ${esc(p.customerName)}.`,
          `<p>Order <strong>${p.orderNumber}</strong> has been delivered. We hope you love wearing it.</p>
<p>If anything isn’t right, reply to this email or <a href="${site.url}/contact" style="color:#b0157a">contact us</a>.</p>`,
        ),
      };
    case "refund-issued":
      return {
        subject: `Refund for ${site.name} order ${p.orderNumber}`,
        html: wrap(
          `Your refund is on its way.`,
          `<p>We’ve issued a refund of <strong>${formatNaira(p.refundAmount ?? 0)}</strong> for order <strong>${p.orderNumber}</strong>. Depending on your bank it can take a few working days to appear.</p>`,
        ),
      };
    case "owner-new-order":
      return {
        subject: `New paid order ${p.orderNumber}: ${formatNaira(p.total)}`,
        html: wrap(
          `New order ${p.orderNumber}`,
          `${p.needsAttention ? `<p style="background:#f6e3df;padding:12px"><strong>Needs attention:</strong> ${esc(p.needsAttention)}</p>` : ""}
<p>${esc(p.customerName)}</p>${itemsTable(p)}
<p style="font-size:14px"><strong>Deliver to</strong><br>${esc(p.address)}</p>`,
        ),
      };
  }
}
