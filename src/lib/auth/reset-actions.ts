"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { auth } from "./server";

// "Forgot password" for customers and the admin: a 6-digit code is emailed by
// Neon Auth (sent through Resend from the shop's own address), then the
// code and a new password set it. The first step answers the same whether or
// not the email has an account, so it can't be used to find out who shops here.

// The email-code endpoints exist at runtime but the server client leaves them untyped.
type AuthResult = { error: { message?: string } | null };
const emailOtp = auth.emailOtp as {
  sendVerificationOtp(body: { email: string; type: "forget-password" }): Promise<AuthResult>;
  resetPassword(body: { email: string; otp: string; password: string }): Promise<AuthResult>;
};

export type ResetState = { step?: "code" | "done"; email?: string; error?: string; fieldErrors?: Record<string, string> };

const emailSchema = z.string().trim().toLowerCase().email("Enter your email address").max(254);

export async function requestResetCode(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) return { fieldErrors: { email: parsed.error.issues[0].message } };
  const email = parsed.data;
  const ip = await clientIp();
  if (!(await rateLimit(`reset-request:${ip}`, 6, 3600)) || !(await rateLimit(`reset-email:${email}`, 3, 3600))) {
    return { error: "Too many codes requested. Please wait an hour and try again.", email };
  }
  // Errors (unknown email, provider hiccup) are not shown, for the reason above.
  await emailOtp.sendVerificationOtp({ email, type: "forget-password" }).catch(() => null);
  return { step: "code", email };
}

const resetSchema = z
  .object({
    email: emailSchema,
    code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from the email"),
    password: z.string().min(8, "Use at least 8 characters").max(128),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, { message: "The passwords don’t match", path: ["confirmPassword"] });

/** The admin account keeps the admin's stricter minimum. */
async function isStaff(email: string) {
  const [row] = await db.$queryRaw<{ id: string }[]>`
    SELECT s.id FROM "StaffMember" s JOIN neon_auth."user" u ON u.id::text = s."authUserId" WHERE lower(u.email) = ${email} LIMIT 1`;
  return Boolean(row);
}

export async function resetPasswordWithCode(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 254);
  if (!(await rateLimit(`reset-code:${await clientIp()}`, 10, 900))) {
    return { step: "code", email, error: "Too many attempts. Please wait a few minutes and try again." };
  }
  const parsed = resetSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { step: "code", email, fieldErrors };
  }
  const d = parsed.data;
  if (d.password.length < 10 && (await isStaff(d.email))) {
    return { step: "code", email, fieldErrors: { password: "Admin passwords need at least 10 characters" } };
  }
  const { error } = await emailOtp.resetPassword({ email: d.email, otp: d.code, password: d.password });
  if (error) {
    const expired = /expired|too many|attempt/i.test(error.message ?? "");
    return {
      step: "code",
      email,
      fieldErrors: { code: expired ? "That code has expired. Ask for a new one below." : "That code isn’t right. Check the email and try again." },
    };
  }
  return { step: "done", email };
}
