import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = { title: "Create account", robots: { index: false } };

export default function Page() {
  return (
    <section className="w-full max-w-xl">
      <h1 className="title-page">Create your account</h1>
      <div className="mt-10">
        <Suspense>
          <AuthForm mode="sign-up" />
        </Suspense>
      </div>
    </section>
  );
}
