import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminSignInForm } from "@/components/admin/admin-sign-in-form";
import { ownerSignUpOpen } from "@/lib/auth/admin-actions";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: `Admin sign in · ${site.name}`, robots: { index: false, follow: false } };

// Staff-only entrance, deliberately separate from customer sign-in: no shop
// chrome and no link to it from the storefront. Until the owner account
// exists this page creates it; after that it only signs in.
export default function AdminSignInPage() {
  return (
    <main id="main" className="flex min-h-svh flex-1 items-center justify-center bg-ink px-4 py-16">
      <div className="w-full max-w-sm rounded-none bg-paper p-8 shadow-[0_20px_60px_rgba(0,0,0,0.25)] sm:p-10">
        <h1 className="title-card">{site.name} admin</h1>
        <Suspense fallback={<p className="mt-1 text-sm text-muted">Loading…</p>}>
          <Entrance />
        </Suspense>
      </div>
    </main>
  );
}

async function Entrance() {
  const signUp = await ownerSignUpOpen();
  return (
    <>
      <p className="mt-1 text-sm text-muted">
        {signUp ? "Create the admin account. Only one can be made." : "For the Kemikouture team only."}
      </p>
      <div className="mt-8">
        <AdminSignInForm signUp={signUp} />
      </div>
    </>
  );
}
