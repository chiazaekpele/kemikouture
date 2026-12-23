import Link from "next/link";

export default function NotFound() {
  return (
    <section className="container-page py-24 text-center">
      <p className="text-sm font-bold">Not found</p>
      <h1 className="title-page mt-6">This page has moved on.</h1>
      <p className="mt-4 text-muted">The piece or page you were looking for isn’t here.</p>
      <Link href="/shop" className="btn-primary mt-10">Continue shopping</Link>
    </section>
  );
}
