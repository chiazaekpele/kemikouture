import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: `Reset admin password · ${site.name}`, robots: { index: false, follow: false } };

// Same look as the admin sign-in: its own entrance, no shop chrome.
export default function AdminForgotPasswordPage() {
  return (
    <div className="flex min-h-svh flex-1 items-center justify-center bg-ink px-4 py-16">
      <div className="w-full max-w-sm rounded-none bg-paper p-8 shadow-[0_20px_60px_rgba(0,0,0,0.25)] f-sm:p-10">
        <h1 className="title-card">Reset admin password</h1>
        <div className="mt-8">
          <ResetPasswordForm signInHref="/admin/sign-in" minLength={10} />
        </div>
      </div>
    </div>
  );
}
