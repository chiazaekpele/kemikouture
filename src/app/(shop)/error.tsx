"use client";

import Link from "next/link";
import { useReloadIfStale } from "@/components/stale-reload";

export default function ShopError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useReloadIfStale(error);
  return (
    <section className="container-page py-24 text-center">
      <p className="text-sm font-bold">Something went wrong</p>
      <h1 className="title-page mt-6">We couldn’t load this page.</h1>
      <p className="mt-4 text-muted">Please try again in a moment.</p>
      <div className="mt-10 flex justify-center gap-4">
        <button type="button" onClick={reset} className="btn-primary">Try again</button>
        <Link href="/" className="btn-secondary">Home</Link>
      </div>
    </section>
  );
}
