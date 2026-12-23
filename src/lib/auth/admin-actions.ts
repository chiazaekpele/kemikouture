"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { consumeSetupCode, ownerSignUpOpen as setupOpen, setupCodeMatches } from "./owner-setup";
import { requireOwner } from "./session";
import { auth } from "./server";
import { SIGN_IN_MESSAGES, accountExists, plainKeyboardPassword, signInFailure } from "./sign-in-errors";

// The admin has its own sign-in, separate from customer accounts: only active
// staff get through, and anyone else is signed straight back out. The owner
// account is created once, with a one-time setup code (see owner-setup.ts);
// once an owner exists, sign-up is closed for good.

export type AdminAuthState = { ok?: boolean; error?: string; email?: string; name?: string };

const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter your email address"),
  password: z.string().min(1, "Enter your password").max(128),
});

export async function adminSignInAction(_prev: AdminAuthState, formData: FormData): Promise<AdminAuthState> {
  const email = String(formData.get("email") ?? "").slice(0, 254);
  if (!(await rateLimit(`admin-sign-in:${await clientIp()}`, 10, 900))) {
    return { error: "Too many attempts. Please try again in a few minutes.", email };
  }
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message, email };

  const wrong = { error: "That email and password don’t match an admin account.", email };
  const attempt = (password: string) =>
    auth.signIn.email({ email: parsed.data.email, password }).catch((e: unknown) => ({ data: null, error: { message: String(e) } }));
  let { data, error } = await attempt(parsed.data.password);
  const plain = error ? plainKeyboardPassword(parsed.data.password) : null;
  if (plain) {
    ({ data, error } = await attempt(plain));
    if (!error) console.info("[admin] signed in after normalising keyboard punctuation or spaces");
  }
  if (error || !data?.user) {
    const kind = signInFailure("admin", parsed.data.email, error, await accountExists(parsed.data.email).catch(() => undefined));
    return kind === "credentials" ? wrong : { error: SIGN_IN_MESSAGES[kind], email };
  }

  const staff = await db.staffMember.findUnique({ where: { authUserId: data.user.id } });
  if (!staff?.isActive) {
    await auth.signOut();
    return wrong;
  }
  return { ok: true };
}

const signUpSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your name").max(80),
    email: z.string().trim().toLowerCase().email("Enter your email address"),
    password: z.string().min(10, "Use at least 10 characters for your password").max(128),
    confirmPassword: z.string(),
    setupCode: z.string().trim().max(40),
  })
  .refine((d) => d.password === d.confirmPassword, { message: "The passwords don’t match", path: ["confirmPassword"] });

/** True while no owner exists and a setup code is waiting. */
export async function ownerSignUpOpen() {
  return setupOpen();
}

export async function adminSignUpAction(_prev: AdminAuthState, formData: FormData): Promise<AdminAuthState> {
  const email = String(formData.get("email") ?? "").slice(0, 254);
  const name = String(formData.get("name") ?? "").slice(0, 80);
  if (!(await rateLimit(`admin-sign-up:${await clientIp()}`, 5, 3600))) {
    return { error: "Too many attempts. Please try again later.", email, name };
  }
  if (!(await ownerSignUpOpen())) return { error: "The admin account already exists. Sign in instead." };
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message, email, name };
  const d = parsed.data;
  if (!(await setupCodeMatches(d.setupCode))) return { error: "That setup code isn’t right. Check it and try again.", email, name };

  const { data, error } = await auth.signUp.email({ name: d.name, email: d.email, password: d.password });
  if (error || !data?.user) {
    if (/exist/i.test(error?.message ?? "")) return { error: "That email already has an account. Use a different email for the admin.", email, name };
    return { error: error?.message || "We couldn’t create the account. Please try again.", email, name };
  }

  // Re-check inside a serialisable transaction so two simultaneous sign-ups
  // can't both become owner.
  const created = await db.$transaction(
    async (tx) => {
      if ((await tx.staffMember.count()) > 0) return false;
      await tx.staffMember.create({ data: { authUserId: data.user.id, role: "OWNER" } });
      await consumeSetupCode(tx);
      return true;
    },
    { isolationLevel: "Serializable" },
  );
  if (!created) {
    await auth.signOut();
    return { error: "The admin account already exists. Sign in instead." };
  }
  return { ok: true };
}

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password").max(128),
    newPassword: z.string().min(10, "Use at least 10 characters for your new password").max(128),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, { message: "The new passwords don’t match", path: ["confirmPassword"] });

export async function changeAdminPassword(_prev: AdminAuthState, formData: FormData): Promise<AdminAuthState> {
  await requireOwner();
  const parsed = passwordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { error } = await auth.changePassword({
    currentPassword: parsed.data.currentPassword,
    newPassword: parsed.data.newPassword,
    revokeOtherSessions: true,
  });
  if (error) return { error: /password/i.test(error.message ?? "") ? "Your current password isn’t right." : "We couldn’t change your password. Please try again." };
  return { ok: true };
}
