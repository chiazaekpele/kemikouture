import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RichText } from "@/components/content/rich-text";
import { getPublishedPage, POLICY_PAGES } from "@/lib/content/pages";

const dateFmt = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "long", year: "numeric" });

export async function generateStaticParams() {
  return POLICY_PAGES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata(props: PageProps<"/policies/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const meta = POLICY_PAGES.find((p) => p.slug === slug);
  if (!meta) return { title: "Not found" };
  const page = await getPublishedPage(slug);
  return { title: meta.title, robots: page ? undefined : { index: false } };
}

export default function PolicyPage(props: PageProps<"/policies/[slug]">) {
  return (
    <section className="container-page max-w-3xl py-12 sm:py-16">
      <Suspense fallback={<div className="h-64 animate-pulse bg-wash" />}>
        <Policy params={props.params} />
      </Suspense>
    </section>
  );
}

async function Policy({ params }: Pick<PageProps<"/policies/[slug]">, "params">) {
  const { slug } = await params;
  const meta = POLICY_PAGES.find((p) => p.slug === slug);
  if (!meta) notFound();
  const page = await getPublishedPage(slug);
  return (
    <>
      <PageHeader
        title={meta.title}
        intro={page ? <p className="text-sm">Last updated {dateFmt.format(page.updatedAt)}</p> : undefined}
      />
      {page ? (
        <>
          <div className="mt-10"><RichText text={page.body} /></div>
        </>
      ) : (
        <div className="mt-10 rounded-none border border-rule p-8">
          <p className="text-lg">We’re finalising this page.</p>
          <p className="mt-2 text-muted">
            If you have a question about {meta.title.toLowerCase()} in the meantime, please{" "}
            <Link href="/contact" className="underline underline-offset-4">contact us</Link> and we’ll be glad to help.
          </p>
        </div>
      )}
      <nav aria-label="Other policies" className="mt-16 border-t border-rule pt-6">
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {POLICY_PAGES.filter((p) => p.slug !== slug).map((p) => (
            <li key={p.slug}><Link href={`/policies/${p.slug}`} className="link-arrow normal-case tracking-normal text-sm font-normal">{p.title}</Link></li>
          ))}
        </ul>
      </nav>
    </>
  );
}
