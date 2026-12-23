// Usage: npm run admin:create -- owner@example.com "Full Name"
// Creates a staff login directly (no customer sign-up) with a one-time password,
// and makes it the Owner. If the email already has a login, it is just granted.
// Targets whichever database .env.local / the environment points at.
import { randomBytes } from "node:crypto";
import { config } from "dotenv";
config({ path: ".env.local" });

const email = process.argv[2]?.trim().toLowerCase();
const name = process.argv[3]?.trim() || email;
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Usage: npm run admin:create -- <email> "<Full name>"');
  process.exit(1);
}

const { db } = await import("../src/lib/db");
let [user] = await db.$queryRaw<{ id: string }[]>`SELECT id FROM neon_auth."user" WHERE lower(email) = ${email} LIMIT 1`;
let password: string | null = null;

if (!user) {
  // Readable but strong: 4 groups of 4 from an unambiguous alphabet.
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(16);
  password = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("").replace(/(.{4})(?!$)/g, "$1-");
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const res = await fetch(`${process.env.NEON_AUTH_BASE_URL}/sign-up/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify({ email, password, name }),
  });
  if (!res.ok) {
    console.error(`Could not create the login (${res.status}): ${(await res.text()).slice(0, 300)}`);
    process.exit(1);
  }
  [user] = await db.$queryRaw<{ id: string }[]>`SELECT id FROM neon_auth."user" WHERE lower(email) = ${email} LIMIT 1`;
}

await db.staffMember.upsert({
  where: { authUserId: user.id },
  create: { authUserId: user.id, role: "OWNER" },
  update: { role: "OWNER", isActive: true },
});
console.log(`${email} is the Owner. Sign in at /admin/sign-in.`);
if (password) console.log(`One-time password: ${password}\nAsk them to change it in Admin → Settings straight away.`);
await db.$disconnect();
