import type { Metadata } from "next";
import { Suspense } from "react";
import { Placeholder, Reveal } from "@/components/motion";
import { PageHeader } from "@/components/layout/page-header";
import { CategoryNav } from "@/components/shop/category-nav";
import { SearchBox } from "@/components/shop/listing-controls";
import { ListingSkeleton, ProductListing } from "@/components/shop/product-listing";

export const metadata: Metadata = {
  title: "Shop",
  description: "Shop Kemikouture: affordable thrift and new dresses, tops, skirts and more.",
};

export default function ShopPage(props: PageProps<"/shop">) {
  return (
    <section className="container-page py-12 sm:py-16">
      <PageHeader
        title="Shop"
        aside={
          <Suspense>
            <SearchBox />
          </Suspense>
        }
      />
      <div className="mt-8">
        <CategoryNav />
      </div>
      <div className="mt-10">
        <Suspense fallback={<Placeholder><ListingSkeleton /></Placeholder>}>
          <Reveal>
          <ProductListing searchParams={props.searchParams} />
          </Reveal>
        </Suspense>
      </div>
    </section>
  );
}
