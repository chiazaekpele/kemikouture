import { timingSafeEqual } from "node:crypto";

/** Cron routes require `Authorization: Bearer $CRON_SECRET` (TRD §12). */
export function isAuthorisedCron(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
