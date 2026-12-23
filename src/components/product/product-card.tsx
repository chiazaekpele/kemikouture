import Link from "next/link";
import type { ProductCard as ProductCardData } from "@/lib/catalogue/queries";
import { ProductPhoto } from "@/components/motion";
import { pieceCode } from "@/lib/drops/format";
import { AvailabilityBadge } from "./availability-badge";
import { Price } from "./price";
import { ProductImage } from "./product-image";

const gridSizes = "(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw";

/** The piece's code tag, printed on the photo's corner. */
export function CodeTag({ product, className = "" }: { product: ProductCardData; className?: string }) {
  if (!product.drop) return null;
  return (
    <span className={`figures absolute left-0 top-0 bg-paper px-2 py-1 text-xs font-bold text-ink ${className}`}>
      <span className="sr-only">Code </span>
      {pieceCode(product.drop.number, product.drop.code)}
    </span>
  );
}

export function ProductCard({
  product,
  priority,
  sizes = gridSizes,
  large = false,
  heading: Heading = "h3",
}: {
  product: ProductCardData;
  priority?: boolean;
  sizes?: string;
  large?: boolean;
  /** One level below the heading the card sits under. */
  heading?: "h2" | "h3";
}) {
  const [first, second] = product.images;
  const soldOut = product.availability === "sold_out";
  return (
    <article className="group relative">
      <Link href={`/products/${product.slug}`} className="block">
        <div className="relative overflow-hidden bg-wash">
          <ProductPhoto slug={product.slug}>
            <ProductImage publicId={first?.publicId} alt={first?.alt ?? product.name} sizes={sizes} priority={priority} className={soldOut ? "opacity-60 grayscale" : ""} />
          </ProductPhoto>
          {second && !soldOut && (
            // Second image on hover, desktop only (PRD S-8).
            <div className="absolute inset-0 hidden opacity-0 transition-opacity duration-500 group-hover:opacity-100 lg:block">
              <ProductImage publicId={second.publicId} alt="" sizes={sizes} />
            </div>
          )}
          <CodeTag product={product} />
          {soldOut && (
            <span className="absolute inset-x-0 bottom-0 bg-ink py-1.5 text-center text-xs font-bold uppercase tracking-[var(--tracking-label)] text-paper">
              Sold out
            </span>
          )}
        </div>
        <div className="mt-2.5 space-y-0.5">
          <Heading title={product.name} className={`line-clamp-2 ${large ? "title-card" : "text-[0.9375rem] font-semibold leading-snug group-hover:underline"}`}>{product.name}</Heading>
          <Price
            amount={product.price}
            compareAt={product.compareAtPrice}
            from={product.hasPriceRange}
            className={`block font-bold ${large ? "text-lg" : "text-[0.9375rem]"}`}
          />
          {product.isOneOff && !soldOut ? (
            <span className="text-xs font-semibold text-pink-ink">One of a kind</span>
          ) : (
            product.availability === "low_stock" && <AvailabilityBadge value="low_stock" />
          )}
        </div>
      </Link>
    </article>
  );
}

/** A page's product grid. Its cards' names are h2s, under the page's h1; pass "h3" when the grid sits under a section heading. */
export function ProductGrid({ products, heading = "h2" }: { products: ProductCardData[]; heading?: "h2" | "h3" }) {
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4">
      {products.map((p, i) => (
        <li key={p.id}>
          <ProductCard product={p} priority={i < 4} heading={heading} />
        </li>
      ))}
    </ul>
  );
}
