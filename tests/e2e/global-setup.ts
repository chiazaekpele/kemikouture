import { config } from "dotenv";
import pg from "pg";

// Restock the sample product the checkout tests buy and reset the sign-up and
// sign-in rate limits, so runs are repeatable. Only touches development data.
export default async function globalSetup() {
  config({ path: ".env.local" });
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  await client.query(`
    UPDATE "Variant" v SET "stockOnHand" = 5
    FROM "Product" p
    WHERE p.id = v."productId" AND p.slug = 'satin-slip-dress' AND v.sku LIKE 'SAMPLE-%'
      AND v."stockReserved" = 0`);
  await client.query(`DELETE FROM "RateLimitHit" WHERE key LIKE 'sign-up:%' OR key LIKE 'sign-in:%' OR key LIKE 'admin-sign-in:%' OR key LIKE 'checkout:%' OR key LIKE 'transfer:%' OR key LIKE 'receipt:%'`);
  await client.end();
}
