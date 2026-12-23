import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default function Page() {
  return (
    <section className="w-full max-w-md">
      <h1 className="title-page">Sign in</h1>
      <div className="mt-10">
        <Suspense>
          <AuthForm mode="sign-in" />
        </Suspense>
      </div>
    </section>
  );
}
