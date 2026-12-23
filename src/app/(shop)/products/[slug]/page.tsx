import type { Metadata } from "next";
import Link from "next/link";
import { dropLabel, pieceCode } from "@/lib/drops/format";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Placeholder, Reveal } from "@/components/motion";
import { SectionHeading } from "@/components/layout/section-heading";
import { Gallery } from "@/components/product/gallery";
import { ProductGrid } from "@/components/product/product-card";
import { SaveButton } from "@/components/product/save-button";
import { BreadcrumbJsonLd, JsonLd } from "@/components/seo/json-ld";
import { SelectionProvider } from "@/components/product/selection-context";
import { VariantPicker } from "@/components/product/variant-picker";
import { isSaved } from "@/lib/account/queries";
import { getCustomerUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { variantAvailability } from "@/lib/catalogue/availability";
import {
  getProductBySlug,
  getRelatedProducts,
  getVariantStock,
  type ProductDetail,
} from "@/lib/catalogue/product";
import { cloudinaryUrl, isSampleImage } from "@/lib/images";
import { formatNaira } from "@/lib/money";
import { site } from "@/lib/site";

export async function generateMetadata(props: PageProps<"/products/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Not found" };
  const description = product.seoDescription ?? product.description.slice(0, 160);
  const image = product.images.find((i) => !isSampleImage(i.publicId));
  // Price in the share title so WhatsApp and Instagram previews show it (PRD P-11).
  const prices = product.variants.map((v) => v.price);
  const priceLabel = prices.length
    ? `${Math.min(...prices) < Math.max(...prices) ? "From " : ""}${formatNaira(Math.min(...prices))}`
    : null;
  return {
    title: product.seoTitle ?? product.name,
    description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title: priceLabel ? `${product.name}, ${priceLabel}` : product.name,
      description,
      images: image ? [{ url: cloudinaryUrl(image.publicId, 1200), width: 1200, alt: image.alt }] : undefined,
    },
  };
}

export default function ProductPage(props: PageProps<"/products/[slug]">) {
  return (
    <Suspense fallback={<Placeholder><ProductSkeleton /></Placeholder>}>
      <Reveal>
        <ProductView params={props.params} />
      </Reveal>
    </Suspense>
  );
}

async function ProductView({ params }: Pick<PageProps<"/products/[slug]">, "params">) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  // Preselect options that only have one value.
  const initial = Object.fromEntries(
    product.options.filter((o) => o.values.length === 1).map((o) => [o.id, o.values[0].id]),
  );
  const category = product.categories[0];

  return (
    <>
      <SelectionProvider initial={initial}>
        <div className="container-page grid grid-cols-[minmax(0,1fr)] gap-10 py-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-16 lg:py-12">
          <div className="min-w-0">
            <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted lg:hidden">
              <Breadcrumb category={category} />
            </nav>
            <Gallery images={product.images} name={product.name} slug={product.slug} />
          </div>

          <div className="lg:sticky lg:top-28 lg:self-start">
            <nav aria-label="Breadcrumb" className="hidden text-sm text-muted lg:block">
              <Breadcrumb category={category} />
            </nav>
            {/* A long name steps down a size so the price and Add to bag stay on the first screen. */}
            <h1 className={`mt-2 ${product.name.length > 40 ? "title-section" : "title-page"}`}>{product.name}</h1>
            {product.drop && product.dropCode && (
              <p className="figures mt-3 text-sm">
                <Link href={`/drops/${product.drop.number}`} className="font-bold underline decoration-pink decoration-2 underline-offset-4">
                  {dropLabel(product.drop.number)}
                </Link>
                {" · "}Code <strong>{pieceCode(product.drop.number, product.dropCode)}</strong>
                <span className="text-muted"> (quote it when you message us)</span>
              </p>
            )}
            {product.isOneOff && <p className="mt-2 text-sm font-semibold text-pink-ink">One of a kind: once it’s gone, it’s gone.</p>}

            <div className="mt-6">
              <Suspense fallback={<div className="h-64 animate-pulse rounded-none bg-wash" />}>
                <PurchasePanel product={product} />
              </Suspense>
            </div>

            <ProductDetails product={product} />
          </div>
        </div>
      </SelectionProvider>

      <BreadcrumbJsonLd
        items={[
          { name: "Shop", path: "/shop" },
          ...(category ? [{ name: category.name, path: `/shop/${category.slug}` }] : []),
          { name: product.name, path: `/products/${product.slug}` },
        ]}
      />

      <Suspense>
        <Related productId={product.id} categorySlugs={product.categories.map((c) => c.slug)} />
      </Suspense>
    </>
  );
}

function Breadcrumb({ category }: { category?: { name: string; slug: string } }) {
  return (
    <>
      <Link href="/shop" className="hover:text-ink">Shop</Link>
      {category && (
        <>
          {" / "}
          <Link href={`/shop/${category.slug}`} className="hover:text-ink">{category.name}</Link>
        </>
      )}
    </>
  );
}

async function PurchasePanel({ product }: { product: ProductDetail }) {
  const [stock, user] = await Promise.all([getVariantStock(product.id), getCustomerUser()]);
  const customer = user ? await db.customer.findUnique({ where: { authUserId: user.id }, select: { id: true } }) : null;
  const saved = customer ? await isSaved(customer.id, product.id) : false;
  return (
    <>
      <VariantPicker productName={product.name} options={product.options} variants={product.variants} stock={stock} />
      <div className="mt-3">
        <SaveButton productId={product.id} initialSaved={saved} signedIn={Boolean(user)} />
      </div>
      <ProductJsonLd product={product} stock={stock} />
    </>
  );
}

function ProductDetails({ product }: { product: ProductDetail }) {
  const sections = [
    { title: "Description", body: product.description, open: true },
    product.fabric && { title: "Fabric", body: product.fabric },
    product.care && { title: "Care", body: product.care },
  ].filter(Boolean) as { title: string; body: string; open?: boolean }[];

  return (
    <div className="mt-10 divide-y divide-rule border-y border-rule">
      {sections.map((s) => (
        <details key={s.title} open={s.open} className="group py-5">
          <summary className="label flex cursor-pointer list-none items-center justify-between">
            {s.title}
            <span aria-hidden className="text-lg transition-transform group-open:rotate-45">+</span>
          </summary>
          <p className="mt-4 whitespace-pre-line leading-relaxed text-body/85">{s.body}</p>
        </details>
      ))}

      <details className="group py-5">
        <summary className="label flex cursor-pointer list-none items-center justify-between">
          Delivery &amp; returns
          <span aria-hidden className="text-lg transition-transform group-open:rotate-45">+</span>
        </summary>
        <p className="mt-4 leading-relaxed text-body/85">
          Delivery options and fees are shown at checkout. See our{" "}
          <Link href="/policies/delivery" className="underline underline-offset-4">delivery</Link> and{" "}
          <Link href="/policies/returns" className="underline underline-offset-4">returns</Link> policies.
        </p>
      </details>
    </div>
  );
}

async function Related({ productId, categorySlugs }: { productId: string; categorySlugs: string[] }) {
  const related = await getRelatedProducts(productId, categorySlugs);
  if (related.length === 0) return null;
  return (
    <section aria-labelledby="related" className="container-page py-20">
      <SectionHeading id="related" title="You may also like" action={{ href: "/shop", label: "See all" }} />
      <div className="mt-10">
        <ProductGrid products={related} heading="h3" />
      </div>
    </section>
  );
}

function ProductJsonLd({ product, stock }: { product: ProductDetail; stock: Awaited<ReturnType<typeof getVariantStock>> }) {
  const url = `${site.url}/products/${product.slug}`;
  const images = product.images.filter((i) => !isSampleImage(i.publicId)).map((i) => cloudinaryUrl(i.publicId, 1200));
  const data = {
    "@type": "Product",
    name: product.name,
    description: product.description,
    image: images,
    brand: { "@type": "Brand", name: site.name },
    offers: product.variants.map((v) => {
      const s = stock[v.id];
      const inStock = s && variantAvailability({ stockOnHand: s.available, stockReserved: 0, lowStockThreshold: s.lowStockThreshold }) !== "sold_out";
      return {
        "@type": "Offer",
        sku: v.sku,
        price: (v.price / 100).toFixed(2),
        priceCurrency: "NGN",
        availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        url,
      };
    }),
  };
  return <JsonLd data={data} />;
}

function ProductSkeleton() {
  return (
    <div className="container-page grid gap-10 py-8 lg:grid-cols-[1.3fr_1fr] lg:py-12" aria-hidden>
      <div className="aspect-[4/5] animate-pulse rounded-none bg-wash" />
      <div className="space-y-4">
        <div className="h-12 w-3/4 animate-pulse rounded-none bg-wash" />
        <div className="h-6 w-1/4 animate-pulse rounded-full bg-wash" />
        <div className="h-64 animate-pulse rounded-none bg-wash" />
      </div>
    </div>
  );
}
