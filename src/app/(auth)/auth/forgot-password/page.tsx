import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = { title: "Forgot password", robots: { index: false } };

export default function Page() {
  return (
    <section className="w-full max-w-md">
      <h1 className="title-page">Forgot password</h1>
      <div className="mt-10">
        <ResetPasswordForm signInHref="/auth/sign-in" />
      </div>
    </section>
  );
}
