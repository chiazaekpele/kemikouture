// Usage: npm run admin:grant -- someone@example.com
// Links an existing Neon Auth user (they must have signed up first) to the Owner role.
import { config } from "dotenv";
config({ path: ".env.local" });

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error("Usage: npm run admin:grant -- <email>");
  process.exit(1);
}

const { db } = await import("../src/lib/db");
const rows = await db.$queryRaw<{ id: string }[]>`
  SELECT id FROM neon_auth."user" WHERE lower(email) = ${email} LIMIT 1`;
if (rows.length === 0) {
  console.error(`No Neon Auth user with email ${email}. Sign up on the site first.`);
  process.exit(1);
}
await db.staffMember.upsert({
  where: { authUserId: rows[0].id },
  create: { authUserId: rows[0].id, role: "OWNER" },
  update: { role: "OWNER", isActive: true },
});
console.log(`${email} is now the Owner.`);
await db.$disconnect();
