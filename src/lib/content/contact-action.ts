"use server";

import { after } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { enqueueNotice, sendPendingEmails } from "@/lib/email/outbox";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { ownerAlertEmail } from "@/lib/settings";

export type ContactState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> };

const schema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(120),
  email: z.string().trim().email("Enter a valid email").max(200),
  phone: z.string().trim().max(30).optional().transform((v) => v || null),
  subject: z.string().trim().max(120).optional().transform((v) => v || null),
  orderRef: z.string().trim().max(40).optional().transform((v) => v || null),
  message: z.string().trim().min(10, "Tell us a little more (at least 10 characters)").max(5000),
  website: z.string().max(0).optional(), // honeypot: real people leave it empty
});

export async function sendContactMessage(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    if (parsed.error.issues.some((i) => i.path[0] === "website")) return { ok: true }; // quietly drop bots
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { error: "Please check the highlighted fields.", fieldErrors };
  }
  if (!(await rateLimit(`contact:${await clientIp()}`, 5, 3600))) {
    return { error: "You’ve sent several messages already. Please try again later, or reach us on WhatsApp." };
  }
  const { website: _honeypot, ...data } = parsed.data;
  void _honeypot;
  await db.contactMessage.create({ data });
  const to = await ownerAlertEmail();
  if (to) {
    await enqueueNotice(db, to, { kind: "owner-contact-message", ...data });
    after(() => sendPendingEmails());
  }
  return { ok: true };
}
