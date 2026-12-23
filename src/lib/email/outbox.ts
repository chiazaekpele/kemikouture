import "server-only";
import { db, type Tx } from "@/lib/db";
import { renderNotice, type NoticePayload } from "./notices";
import { renderTemplate, type OrderEmailPayload, type TemplateName } from "./templates";

// Emails are queued in EmailOutbox and sent after the order transaction commits,
// so an email outage never blocks an order (TRD §11). Cron retries failures.

export async function enqueueEmail(tx: Tx, to: string, template: TemplateName, payload: OrderEmailPayload) {
  await tx.emailOutbox.create({ data: { to, template, payload } });
}

/** Queue a non-order email (contact, feedback request, low stock). */
export async function enqueueNotice(client: Tx | typeof db, to: string, payload: NoticePayload) {
  await client.emailOutbox.create({ data: { to, template: payload.kind, payload } });
}

const MAX_ATTEMPTS = 5;

export async function sendPendingEmails(limit = 20) {
  const pending = await db.emailOutbox.findMany({
    where: { sentAt: null, attempts: { lt: MAX_ATTEMPTS } },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
  for (const email of pending) {
    try {
      const payload = email.payload as { kind?: string };
      const { subject, html, replyTo } =
        payload.kind && payload.kind === email.template
          ? renderNotice(payload as NoticePayload)
          : { ...renderTemplate(email.template as TemplateName, email.payload as OrderEmailPayload), replyTo: undefined };
      await deliver(email.to, subject, html, replyTo);
      await db.emailOutbox.update({ where: { id: email.id }, data: { sentAt: new Date(), attempts: { increment: 1 } } });
    } catch (err) {
      await db.emailOutbox.update({
        where: { id: email.id },
        data: { attempts: { increment: 1 }, lastError: String(err).slice(0, 500) },
      });
    }
  }
  return pending.length;
}

async function deliver(to: string, subject: string, html: string, replyTo?: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    // No email provider yet: log locally instead of sending.
    console.info(`[email:not-sent] to=${to} subject="${subject}"`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, html, ...(replyTo ? { reply_to: replyTo } : {}) }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
}
