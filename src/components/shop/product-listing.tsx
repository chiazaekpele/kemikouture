import Link from "next/link";
import { ProductGrid } from "@/components/product/product-card";
import { parseListingParams, type SearchParams } from "@/lib/catalogue/params";
import { listProducts } from "@/lib/catalogue/queries";
import { Filters, SortSelect } from "./listing-controls";

type Props = {
  searchParams: Promise<SearchParams>;
  category?: string;
};

export async function ProductListing({ searchParams, category }: Props) {
  const query = { ...parseListingParams(await searchParams), category };
  const { products, facets, total } = await listProducts(query);
  const hasFacets = facets.sizes.length > 0 || facets.colours.length > 0 || facets.priceRange;

  return (
    <div className="grid gap-10 f-lg:grid-cols-[220px_1fr]">
      {hasFacets && (
        <aside aria-label="Filters">
          {/* Collapsible on mobile, always open on desktop. */}
          <details className="group border-y border-rule py-4 f-lg:border-0 f-lg:py-0" open>
            <summary className="label flex cursor-pointer list-none items-center justify-between f-lg:hidden">
              Filters <span aria-hidden className="group-open:rotate-45 transition-transform">+</span>
            </summary>
            <div className="mt-6 f-lg:mt-0">
              <Filters facets={facets} />
            </div>
          </details>
        </aside>
      )}

      <div className={hasFacets ? "" : "f-lg:col-span-2"}>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-muted" aria-live="polite">
            {total} {total === 1 ? "piece" : "pieces"}
            {query.q && (
              <>
                {" "}for “<span className="text-body">{query.q}</span>”
              </>
            )}
          </p>
          {total > 1 && <SortSelect />}
        </div>

        {products.length > 0 ? (
          <ProductGrid products={products} />
        ) : (
          <div className="rounded-none border border-rule px-6 py-16 text-center">
            <p className="title-card">Nothing matches just yet.</p>
            <p className="mt-3 text-muted">Try fewer filters, or browse everything.</p>
            <Link href="/shop" className="btn-secondary mt-8">
              View all pieces
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export function ListingSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 lg:grid-cols-4" aria-hidden>
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i}>
          <div className="aspect-[4/5] animate-pulse rounded-none bg-wash" />
          <div className="mt-3 h-4 w-3/4 animate-pulse rounded-full bg-wash" />
          <div className="mt-2 h-4 w-1/3 animate-pulse rounded-full bg-wash" />
        </div>
      ))}
    </div>
  );
}
