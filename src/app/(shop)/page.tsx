import Link from "next/link";
import { CoverImage } from "@/components/content/cover-image";
import { Countdown } from "@/components/content/countdown";
import { Masthead } from "@/components/layout/logo";
import { SectionHeading } from "@/components/layout/section-heading";
import { ProductCard } from "@/components/product/product-card";
import { ProductImage } from "@/components/product/product-image";
import { JsonLd } from "@/components/seo/json-ld";
import { getDropIssue, getFeaturedProducts, getNavCategories, type DropSummary, type ProductCard as Piece } from "@/lib/catalogue/queries";
import { getSiteCopy, type SiteCopy } from "@/lib/content/site-copy";
import { dropLabel, dropTime, pieceCode } from "@/lib/drops/format";
import { formatNaira } from "@/lib/money";
import { getSiteSettings } from "@/lib/settings";
import { site } from "@/lib/site";

// The home page is this week's issue of a fashion magazine: the masthead, the
// drop's issue strip, the star piece as the cover with its price on a round
// sticker, then the rest of the drop laid out unevenly like a spread. Before the
// first drop is released, the newest pieces stand in.
export default async function HomePage() {
  const [copy, issue] = await Promise.all([getSiteCopy(), getDropIssue()]);
  const pieces = issue.drop ? issue.pieces : await getFeaturedProducts(9);
  const [star, ...rest] = pieces;

  return (
    <>
      <section aria-label="Cover" className="container-page pt-4 [container-type:inline-size] sm:pt-6">
        <Masthead as="h1" className="kk-enter-mast masthead-outline -ml-[0.04em] text-pink" />
        <IssueStrip drop={issue.drop} count={pieces.length} />
      </section>

      <section aria-label={star ? star.name : "This week"} className="container-page mt-3 grid gap-x-8 gap-y-10 lg:mt-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Cover copy={copy} star={star} />
        <div className="flex min-h-0 flex-col gap-8 lg:max-h-[min(calc(100svh-15rem),56rem)]">
          {pieces.length > 1 && <Contents pieces={pieces} drop={issue.drop} />}
          {copy.heroTitle && <p className="cover-line self-start bg-pink px-4 py-3 text-3xl sm:text-4xl">{copy.heroTitle}</p>}
        </div>
      </section>

      {issue.upcoming && <NextDrop drop={issue.upcoming} />}

      {rest.length > 0 && <Spread title={copy.newInTitle || "In this drop"} pieces={rest} drop={issue.drop} />}

      <Categories title={copy.categoriesTitle} />

      {(copy.aboutTitle || copy.aboutText) && (
        <section className="container-page mt-24 grid gap-6 border-y-2 border-ink py-12 sm:mt-32 sm:py-16 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-end">
          {copy.aboutTitle && <h2 className="cover-line text-4xl sm:text-5xl lg:text-6xl">{copy.aboutTitle}</h2>}
          <div>
            {copy.aboutText && <p className="max-w-md text-lg leading-relaxed">{copy.aboutText}</p>}
            <Link href="/our-story" className="link-arrow mt-6">Our story</Link>
          </div>
        </section>
      )}

      {(copy.featureTitle || copy.featureText) && (
        <section className="container-page mt-16 sm:mt-24">
          <div className="grid bg-pink text-ink md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            {/* Set like a magazine's subscribe page: a big italic line, then the small print and the action under a rule. */}
            <div className="px-5 py-10 sm:px-10 sm:py-14">
              {copy.featureTitle && <h2 className="cover-line text-5xl sm:text-6xl">{copy.featureTitle}</h2>}
              <div className={copy.featureTitle ? "mt-8 border-t-2 border-ink pt-6" : ""}>
                {copy.featureText && <p className="max-w-md text-lg leading-relaxed">{copy.featureText}</p>}
                <Link href="/auth/sign-up" className="btn-primary mt-6">{copy.featureButton || "Create an account"}</Link>
              </div>
            </div>
            {copy.featureImage && (
              <div className="relative aspect-[4/3] md:aspect-auto">
                <CoverImage publicId={copy.featureImage} sizes="(min-width: 768px) 40vw, 100vw" />
              </div>
            )}
          </div>
        </section>
      )}
      <OrganizationJsonLd />
    </>
  );
}

/** Drop number, release date and piece count between two rules, like an issue line under a masthead. */
function IssueStrip({ drop, count }: { drop: DropSummary | null; count: number }) {
  return (
    <p className="issue-strip mt-2">
      <span className="min-w-0 truncate">{drop ? `${dropLabel(drop.number)}${drop.title ? ` · ${drop.title}` : ""}` : "New in"}</span>
      {drop?.releasedAt && <span className="hidden shrink-0 sm:inline">Out {dropTime(drop.releasedAt)}</span>}
      {count > 0 && <span className="figures shrink-0">{count} {count === 1 ? "piece" : "pieces"}</span>}
    </p>
  );
}

function sizeRange(p: Piece) {
  const sizes = p.optionValues.size ?? [];
  if (sizes.length === 0) return null;
  if (sizes.length === 1) return `Size ${sizes[0]}`;
  return `${sizes[0]} to ${sizes.at(-1)}`;
}

/**
 * The star piece as the magazine cover: its photo to the fold, its name and
 * sizes on a slab, the price on a round sticker in the
 * logo's ring colours, and the way to buy on a black bar across the bottom.
 */
function Cover({ copy, star }: { copy: SiteCopy; star: Piece | undefined }) {
  const second = star ? [star.name, sizeRange(star)].filter(Boolean).join(", ") : copy.heroSubtitle;
  return (
    <div className="kk-enter-cover relative isolate flex aspect-[4/5] max-h-[calc(100svh-9rem)] min-h-[28rem] w-full flex-col justify-between overflow-hidden bg-wash sm:aspect-[5/6] lg:aspect-auto lg:h-[min(calc(100svh-15rem),56rem)] lg:max-h-none">
      <div className="absolute inset-0 -z-10">
        {star ? (
          <ProductImage
            publicId={star.images[0]?.publicId}
            alt={star.images[0]?.alt ?? star.name}
            sizes="(min-width: 1024px) 64vw, 100vw"
            priority
            className="!aspect-auto h-full"
          />
        ) : (
          <CoverImage publicId={copy.heroImage} sizes="(min-width: 1024px) 64vw, 100vw" priority />
        )}
      </div>

      <div className="flex flex-col items-start p-3 sm:p-5">
        {!star && second && <p className="cover-line max-w-[18ch] self-end bg-paper px-3 py-2 text-right text-xl sm:text-2xl">{second}</p>}
      </div>

      {star && (
        <div className="relative">
          {/* A caption in the photo's bottom corner, clear of the garment. */}
          {second && (
            <p className="cover-line absolute bottom-full left-3 mb-3 max-w-[calc(100%-8.5rem)] bg-paper px-3 py-2 text-lg text-balance sm:left-5 sm:mb-5 sm:max-w-[60%] sm:text-2xl">{second}</p>
          )}
          <PriceSticker piece={star} />
          <div className="flex items-center gap-3 bg-ink p-3 sm:p-4">
            <Link href={`/products/${star.slug}`} className="btn-pink flex-1 sm:flex-none sm:px-10">
              {star.availability === "sold_out" ? "See this piece" : "Shop this piece"}
            </Link>
            {star.drop && (
              <span className="figures text-sm font-bold text-paper">
                <span className="sr-only">Code </span>
                {pieceCode(star.drop.number, star.drop.code)}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** Round price sticker, tilted, in the butter-to-lilac of the logo's ring. */
function PriceSticker({ piece }: { piece: Piece }) {
  return (
    <p className="kk-enter-sticker absolute -top-28 right-3 grid size-24 -rotate-[8deg] place-items-center rounded-full border-2 border-ink bg-[linear-gradient(135deg,var(--color-butter),var(--color-lilac))] text-center leading-none text-ink sm:-top-32 sm:right-5 sm:size-28">
      <span>
        {piece.hasPriceRange && <span className="block text-[0.625rem] font-bold uppercase">From</span>}
        <span className="figures block text-xl font-black sm:text-2xl">{formatNaira(piece.price)}</span>
        {piece.isOneOff && piece.availability !== "sold_out" && <span className="mt-1 block text-[0.625rem] font-bold uppercase">One of a kind</span>}
        {!piece.isOneOff && piece.availability === "low_stock" && <span className="mt-1 block text-[0.625rem] font-bold uppercase">Few left</span>}
        {piece.availability === "sold_out" && <span className="mt-1 block text-[0.625rem] font-bold uppercase">Sold out</span>}
      </span>
    </p>
  );
}

/** Contents lists this many pieces; a bigger drop links to its full page. */
const CONTENTS_SHOWN = 8;

/** The drop's contents page: beside the cover on desktop, under it on phones. Every piece with its code and price. */
function Contents({ pieces, drop }: { pieces: Piece[]; drop: DropSummary | null }) {
  return (
    <nav aria-label="In this drop" className="flex min-h-0 flex-1 flex-col">
      <h2 className="title-section border-b-2 border-ink pb-3">Contents</h2>
      <ol className="min-h-0 flex-1 divide-y divide-ink/15 overflow-y-auto">
        {pieces.slice(0, CONTENTS_SHOWN).map((p) => (
          <li key={p.id}>
            <Link href={`/products/${p.slug}`} className="group grid grid-cols-[3.75rem_minmax(0,1fr)_auto] items-baseline gap-3 py-3">
              <span className="figures text-sm font-bold">{p.drop ? pieceCode(p.drop.number, p.drop.code) : ""}</span>
              <span className={`truncate font-semibold group-hover:underline ${p.availability === "sold_out" ? "text-muted line-through" : ""}`}>{p.name}</span>
              <span className="figures text-sm font-bold">{formatNaira(p.price)}</span>
            </Link>
          </li>
        ))}
      </ol>
      <Link href={drop ? `/drops/${drop.number}` : "/shop"} className="link-arrow mt-4 self-start">
        {pieces.length > CONTENTS_SHOWN ? `See all ${pieces.length} pieces` : drop ? "See the whole drop" : "Shop all"}
      </Link>
    </nav>
  );
}

/** The next announced drop, as a black band with the time in her pink. */
function NextDrop({ drop }: { drop: DropSummary }) {
  return (
    <section aria-label="Next drop" className="mt-10 bg-ink text-paper sm:mt-14">
      <div className="container-page flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 py-6">
        <p className="title-section">
          Next: {dropLabel(drop.number)}
          {drop.title && <em className="font-bold"> {drop.title}</em>}
        </p>
        <p className="figures flex flex-wrap items-baseline gap-x-3 text-lg font-bold text-pink">
          {drop.liveAt ? dropTime(drop.liveAt) : "Coming soon"}
          {drop.liveAt && (
            <span className="text-paper">
              <Countdown to={drop.liveAt.toISOString()} />
            </span>
          )}
        </p>
      </div>
    </section>
  );
}

/**
 * The rest of the drop as a magazine spread: the first piece printed large
 * across two columns and two rows, the others at normal size around it.
 */
function Spread({ title, pieces, drop }: { title: string; pieces: Piece[]; drop: DropSummary | null }) {
  const [lead, ...others] = pieces;
  return (
    <section aria-labelledby="spread" className="container-page mt-16 sm:mt-24">
      <SectionHeading id="spread" title={title} action={{ href: drop ? `/drops/${drop.number}` : "/shop", label: "See all" }} />
      <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4">
        <li className="col-span-2 row-span-2">
          <ProductCard product={lead} large sizes="(min-width: 1024px) 50vw, (min-width: 640px) 66vw, 100vw" />
        </li>
        {others.slice(0, 10).map((p) => (
          <li key={p.id}>
            <ProductCard product={p} />
          </li>
        ))}
      </ul>
    </section>
  );
}

async function Categories({ title }: { title: string }) {
  const categories = await getNavCategories();
  if (categories.length === 0) return null;
  return (
    <section aria-labelledby="shop-by" className="container-page mt-16 sm:mt-24">
      <SectionHeading id="shop-by" title={title || "Shop by category"} />
      <ul className="mt-2 divide-y divide-ink/15">
        {categories.map((c) => (
          <li key={c.id}>
            <Link href={`/shop/${c.slug}`} className="group flex items-baseline justify-between gap-4 py-3 sm:py-4">
              <span className="font-display text-3xl font-black tracking-[-0.02em] group-hover:italic sm:text-5xl">{c.name}</span>
              <span aria-hidden className="text-xl transition-transform group-hover:translate-x-1">→</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function OrganizationJsonLd() {
  const s = await getSiteSettings();
  const data = {
    "@type": "Organization",
    name: site.name,
    url: site.url,
    description: site.description,
    sameAs: [s.instagram, s.tiktok, s.facebook].filter(Boolean),
    ...(s.contactEmail ? { email: s.contactEmail } : {}),
  };
  return <JsonLd data={data} />;
}
