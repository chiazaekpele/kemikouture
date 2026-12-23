import Link from "next/link";
import { site } from "@/lib/site";

// Root fallback, used when notFound() is thrown above a segment's own
// not-found page (e.g. the admin layout denying a non-owner).
export default function NotFound() {
  return (
    <main id="main" className="flex flex-1 items-center justify-center px-4 py-24 text-center">
      <div>
        <Link href="/" className="title-card">{site.name}</Link>
        <h1 className="title-page mt-10">This page has moved on.</h1>
        <p className="mt-4 text-muted">The page you were looking for isn’t here.</p>
        <Link href="/shop" className="btn-primary mt-10">Continue shopping</Link>
      </div>
    </main>
  );
}
