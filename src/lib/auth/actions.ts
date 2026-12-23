"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { NIGERIA_LGAS, NIGERIAN_STATES } from "@/lib/nigeria";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { auth } from "./server";
import { SIGN_IN_MESSAGES, accountExists, plainKeyboardPassword, signInFailure } from "./sign-in-errors";

// Sign-up collects the customer's profile with the account (full name,
// phone, state, LGA, delivery address); sign-in is email + password.

export type AuthState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  /** What was typed (never the password), so the form refills after an error. */
  values?: Record<string, string>;
};

function typed(formData: FormData) {
  const values: Record<string, string> = {};
  for (const [k, v] of formData) if (k !== "password" && typeof v === "string") values[k] = v.slice(0, 254);
  return values;
}

const signUpSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name").max(80),
    email: z.string().trim().toLowerCase().email("Enter a valid email address"),
    phone: z
      .string()
      .trim()
      .transform((v) => v.replace(/[\s()-]/g, ""))
      .refine((v) => /^(\+?234|0)[789][01]\d{8}$/.test(v), "Enter a Nigerian phone number, e.g. 0813 956 3816"),
    state: z.enum(NIGERIAN_STATES, { message: "Choose your state" }),
    lga: z.string().trim().min(1, "Choose your local government area"),
    address: z.string().trim().min(5, "Enter your delivery address").max(200),
    password: z.string().min(8, "Passwords need at least 8 characters").max(128),
  })
  .refine((d) => NIGERIA_LGAS[d.state].includes(d.lga), { path: ["lga"], message: "Choose your local government area" });

function fieldErrors(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

export async function signUpAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const values = typed(formData);
  if (!(await rateLimit(`sign-up:${await clientIp()}`, 30, 3600))) {
    return { error: "Too many attempts. Please try again in a little while.", values };
  }
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  const d = parsed.data;

  if (await db.customer.findUnique({ where: { email: d.email }, select: { id: true } })) {
    return { fieldErrors: { email: "An account with this email already exists. Sign in instead." }, values };
  }

  const { data, error } = await auth.signUp.email({ name: d.fullName, email: d.email, password: d.password });
  if (error || !data?.user) {
    const message = error?.message ?? "";
    if (/exist/i.test(message)) return { fieldErrors: { email: "An account with this email already exists. Sign in instead." }, values };
    if (/password/i.test(message)) return { fieldErrors: { password: message }, values };
    return { error: message || "We couldn’t create your account. Please try again.", values };
  }

  await db.customer.create({
    data: {
      authUserId: data.user.id,
      fullName: d.fullName,
      email: d.email,
      phone: d.phone,
      state: d.state,
      lga: d.lga,
      addresses: {
        create: { fullName: d.fullName, phone: d.phone, line1: d.address, city: d.lga, state: d.state, lga: d.lga, isDefault: true },
      },
    },
  });
  return { ok: true };
}

const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter your email address"),
  password: z.string().min(1, "Enter your password").max(128),
});

export async function signInAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const values = typed(formData);
  if (!(await rateLimit(`sign-in:${await clientIp()}`, 20, 900))) {
    return { error: "Too many attempts. Please try again in a few minutes.", values };
  }
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  const wrong = "That email and password don’t match. Please try again.";
  const attempt = (password: string) =>
    auth.signIn.email({ email: parsed.data.email, password }).catch((e: unknown) => ({ data: null, error: { message: String(e) } }));
  let { data, error } = await attempt(parsed.data.password);
  const plain = error ? plainKeyboardPassword(parsed.data.password) : null;
  if (plain) {
    ({ data, error } = await attempt(plain));
    if (!error) console.info("[shop] signed in after normalising keyboard punctuation or spaces");
  }
  if (error || !data?.user) {
    const kind = signInFailure("shop", parsed.data.email, error, await accountExists(parsed.data.email).catch(() => undefined));
    return { error: kind === "credentials" ? wrong : SIGN_IN_MESSAGES[kind], values };
  }
  // Admin accounts sign in on the admin side only; here they get the same
  // answer as a wrong password, so the shop never reveals who the admin is.
  if (await db.staffMember.findUnique({ where: { authUserId: data.user.id }, select: { id: true } })) {
    await auth.signOut();
    return { error: wrong, values };
  }
  return { ok: true };
}
