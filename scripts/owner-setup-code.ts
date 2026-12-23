// Usage: npm run admin:setup-code [-- <days valid, default 7>]
// Makes the one-time code the owner enters to create her admin account, and
// prints it once. Only its hash is stored. Running it again replaces the code.
// Targets whichever database .env.local / the environment points at.
import { randomInt } from "node:crypto";
import { config } from "dotenv";
config({ path: ".env.local" });

const days = Number(process.argv[2] ?? 7);
const { db } = await import("../src/lib/db");
const { SETUP_KEY, hashSetupCode } = await import("../src/lib/auth/owner-setup");

if ((await db.staffMember.count()) > 0) {
  console.error("An admin already exists; owner sign-up is closed.");
  process.exit(1);
}
// No 0/O or 1/I, so it reads cleanly over WhatsApp.
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const raw = Array.from({ length: 12 }, () => alphabet[randomInt(alphabet.length)]).join("");
const code = raw.match(/.{4}/g)!.join("-");
const expiresAt = new Date(Date.now() + days * 86_400_000).toISOString();
const value = { hash: hashSetupCode(code), expiresAt };
await db.siteSetting.upsert({ where: { key: SETUP_KEY }, create: { key: SETUP_KEY, value }, update: { value } });
console.log(`Setup code: ${code}\nValid until ${expiresAt.slice(0, 10)}. Share it only with the owner.`);
await db.$disconnect();
