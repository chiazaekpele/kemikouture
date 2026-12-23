import { randomInt } from "node:crypto";

// Crockford base32 without ambiguous characters (no I, L, O, U).
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** e.g. "KK26-7KQ4XD" (TRD §7.4). Uniqueness is enforced by the DB constraint. */
export function generateOrderNumber(now = new Date()) {
  const year = String(now.getUTCFullYear()).slice(-2);
  let suffix = "";
  for (let i = 0; i < 6; i++) suffix += ALPHABET[randomInt(ALPHABET.length)];
  return `KK${year}-${suffix}`;
}

export function paymentReference(orderNumber: string) {
  return `${orderNumber}-${Date.now().toString(36).toUpperCase()}`;
}
