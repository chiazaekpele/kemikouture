import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Placeholder, Reveal } from "@/components/motion";
import { BreadcrumbJsonLd } from "@/components/seo/json-ld";
import { PageHeader } from "@/components/layout/page-header";
import { CategoryNav } from "@/components/shop/category-nav";
import { ListingSkeleton, ProductListing } from "@/components/shop/product-listing";
import { getCategory } from "@/lib/catalogue/queries";

export async function generateMetadata(props: PageProps<"/shop/[category]">): Promise<Metadata> {
  const { category } = await props.params;
  const data = await getCategory(category);
  if (!data) return { title: "Not found" };
  return { title: data.name, description: data.description ?? `Shop ${data.name} at Kemikouture.` };
}

export default function CategoryPage(props: PageProps<"/shop/[category]">) {
  return (
    <section className="container-page py-12 sm:py-16">
      <Suspense fallback={<div className="min-h-svh" />}>
        <CategoryView {...props} />
      </Suspense>
    </section>
  );
}

async function CategoryView({ params, searchParams }: PageProps<"/shop/[category]">) {
  const { category } = await params;
  const data = await getCategory(category);
  if (!data) notFound();

  return (
    <>
      <PageHeader
        breadcrumb={<Link href="/shop" className="hover:text-ink">Shop</Link>}
        title={data.name}
        intro={data.description}
      />
      <BreadcrumbJsonLd
        items={[
          { name: "Shop", path: "/shop" },
          { name: data.name, path: `/shop/${data.slug}` },
        ]}
      />
      <div className="mt-8">
        <CategoryNav current={data.slug} />
      </div>
      <div className="mt-10">
        <Suspense fallback={<Placeholder><ListingSkeleton /></Placeholder>}>
          <Reveal>
          <ProductListing searchParams={searchParams} category={data.slug} />
          </Reveal>
        </Suspense>
      </div>
    </>
  );
}
