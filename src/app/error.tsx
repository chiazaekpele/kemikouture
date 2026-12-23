"use client";

import Link from "next/link";
import { useReloadIfStale } from "@/components/stale-reload";

// Errors outside the shop pages (admin, sign-in, checkout).
export default function AppError({ error }: { error: Error & { digest?: string }; reset: () => void }) {
  useReloadIfStale(error);
  return (
    <section className="mx-auto max-w-md px-6 py-24 text-center">
      <h1 className="title-page">Something went wrong.</h1>
      <p className="mt-4 text-muted">Reload the page to try again. If you were filling in a form, check it before sending it again.</p>
      <div className="mt-10 flex justify-center gap-4">
        <button type="button" onClick={() => window.location.reload()} className="btn-primary">Reload</button>
        <Link href="/" className="btn-secondary">Home</Link>
      </div>
    </section>
  );
}
