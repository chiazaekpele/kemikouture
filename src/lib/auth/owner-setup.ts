import { createHash, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";

// Owner sign-up needs a one-time setup code, so whoever finds the admin page
// first can't claim the shop. `npm run admin:setup-code` makes one (only its
// hash is stored); it expires, and it is deleted once the owner account exists.
// With no code in the database, the admin page offers sign-in only.

export const SETUP_KEY = "owner-setup-code";

type Stored = { hash: string; expiresAt: string };

export const hashSetupCode = (code: string) =>
  createHash("sha256").update(code.trim().toUpperCase().replace(/[\s-]/g, "")).digest("hex");

async function stored(): Promise<Stored | null> {
  const row = await db.siteSetting.findUnique({ where: { key: SETUP_KEY } });
  const v = row?.value as Stored | undefined;
  if (!v?.hash || !v.expiresAt || new Date(v.expiresAt) < new Date()) return null;
  return v;
}

/** True while no admin exists and an unexpired setup code is waiting. */
export async function ownerSignUpOpen() {
  if ((await db.staffMember.count()) > 0) return false;
  return Boolean(await stored());
}

export async function setupCodeMatches(code: string) {
  const s = await stored();
  if (!s || !code) return false;
  const a = Buffer.from(hashSetupCode(code), "hex");
  const b = Buffer.from(s.hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function consumeSetupCode(tx: Pick<typeof db, "siteSetting">) {
  await tx.siteSetting.deleteMany({ where: { key: SETUP_KEY } });
}
