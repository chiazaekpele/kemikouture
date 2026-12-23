import { connection } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/rate-limit";

// Receives reports from the tiny watchdog script in the root layout: a script
// error, or the site's code never starting. Admin → Site health lists them, so
// a phone the shop doesn't work on shows up even if the customer never says.

const report = z.object({
  kind: z.enum(["error", "boot"]),
  message: z.string().trim().min(1).max(500),
  page: z.string().trim().max(300),
});

const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|whatsapp\/|vercel/i;

export async function POST(request: Request) {
  await connection();
  const text = await request.text();
  if (text.length > 2000) return new Response(null, { status: 413 });
  const userAgent = (request.headers.get("user-agent") ?? "").slice(0, 400);
  if (!userAgent || BOT.test(userAgent)) return new Response(null, { status: 204 });
  if (!(await rateLimit(`client-report:${await clientIp()}`, 10, 3600))) return new Response(null, { status: 204 });

  let parsed;
  try {
    parsed = report.safeParse(JSON.parse(text));
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!parsed.success) return new Response(null, { status: 400 });
  await db.clientReport.create({ data: { ...parsed.data, userAgent } });
  return new Response(null, { status: 204 });
}
