import { connection } from "next/server";
import { isAuthorisedCron } from "@/lib/cron";
import { db } from "@/lib/db";
import { sendPendingEmails } from "@/lib/email/outbox";

// Hourly (netlify/functions): retry emails that failed to send (TRD §11).
export async function GET(request: Request) {
  await connection();
  if (!isAuthorisedCron(request)) return new Response("Unauthorized", { status: 401 });
  const processed = await sendPendingEmails(50);
  // Browser problem reports are kept for 30 days.
  const { count: oldReports } = await db.clientReport.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 30 * 86_400_000) } } });
  return Response.json({ processed, oldReports });
}
