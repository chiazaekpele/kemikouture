import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { auth } from "./server";

export const getSessionUser = cache(async function getSessionUser() {
  // Sessions are per request; never part of a prerendered shell.
  await connection();
  const { data: session } = await auth.getSession();
  return session?.user ?? null;
});

/**
 * The signed-in shopper. The admin and the shop are separate sides: an admin
 * login never counts as a customer, so to the shop it looks signed out.
 */
export const getCustomerUser = cache(async function getCustomerUser() {
  const user = await getSessionUser();
  if (!user) return null;
  const staff = await db.staffMember.findUnique({ where: { authUserId: user.id }, select: { id: true } });
  return staff ? null : user;
});

/**
 * The customer row for a shopper. Sign-up creates it with the profile; a login
 * without one gets a bare row filled from the auth user so carts and orders
 * still work. Memoised per request, and the insert tolerates a concurrent
 * duplicate.
 */
export const ensureCustomer = cache(async function ensureCustomer(user: { id: string; name: string; email: string }) {
  const existing = await db.customer.findUnique({ where: { authUserId: user.id } });
  if (existing) return existing;
  await db.$executeRaw`
    INSERT INTO "Customer" (id, "authUserId", "fullName", email, phone, state, lga, "marketingConsent", "createdAt", "updatedAt")
    VALUES (${"c" + crypto.randomUUID().replace(/-/g, "")}, ${user.id}, ${user.name}, ${user.email.toLowerCase()}, '', '', '', false, now(), now())
    ON CONFLICT DO NOTHING`;
  return db.customer.findUniqueOrThrow({ where: { authUserId: user.id } });
});

/** Signed-in customer, created on first use. Redirects to sign-in when signed out. */
export async function requireCustomer(next = "/account") {
  const user = await getCustomerUser();
  if (!user) redirect(`/auth/sign-in?redirectTo=${encodeURIComponent(next)}`);
  const customer = await ensureCustomer(user);
  return { user, customer };
}

/** Admin access: Owner only in v1 (PRD O-8). Unknown users get a 404, not a hint. */
export async function requireOwner() {
  const user = await getSessionUser();
  if (!user) redirect("/admin/sign-in");
  const staff = await db.staffMember.findUnique({ where: { authUserId: user.id } });
  if (!staff?.isActive || staff.role !== "OWNER") {
    notFound();
  }
  return { user, staff };
}
