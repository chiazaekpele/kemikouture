import "server-only";
import { headers } from "next/headers";
import { db } from "@/lib/db";

// Fixed-window rate limiting stored in Postgres, so it holds across serverless
// instances without another service (TRD §12). Neon Auth rate-limits sign-in itself.

export async function clientIp() {
  const h = await headers();
  // Netlify sets x-nf-client-connection-ip itself; x-forwarded-for can carry
  // values the visitor sent, so it is only the fallback (local development).
  return h.get("x-nf-client-connection-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

/** Returns true if allowed. `limit` requests per `windowSeconds` for `key`. */
export async function rateLimit(key: string, limit: number, windowSeconds: number) {
  const windowStart = new Date(Math.floor(Date.now() / (windowSeconds * 1000)) * windowSeconds * 1000);
  const [row] = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimitHit" (key, "windowStart", count) VALUES (${key}, ${windowStart}, 1)
    ON CONFLICT (key, "windowStart") DO UPDATE SET count = "RateLimitHit".count + 1
    RETURNING count`;
  // Opportunistic cleanup of old windows.
  if (Math.random() < 0.02) {
    await db.rateLimitHit.deleteMany({ where: { windowStart: { lt: new Date(Date.now() - 86_400_000) } } });
  }
  return row.count <= limit;
}
