import Link from "next/link";
import { Suspense } from "react";
import { BagLink } from "@/components/cart/bag-link";
import { CoverImage } from "@/components/content/cover-image";
import { getNavCategories } from "@/lib/catalogue/queries";
import { mainNav } from "@/lib/site";
import { Logo } from "./logo";
import { MobileNav, type NavCategory } from "./mobile-nav";

export async function SiteHeader() {
  const categories = await getNavCategories();
  const nav = [...mainNav];
  return (
    <header className="sticky top-0 z-40 border-b-2 border-ink bg-paper">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
      >
        Skip to content
      </a>
      <div className="container-page grid h-16 grid-cols-[1fr_auto_1fr] items-center lg:h-[4.5rem]">
        <div className="flex h-full items-center gap-8">
          <Suspense fallback={<span aria-hidden className="-ml-1 block size-7 xl:hidden" />}>
            <MobileNav items={nav} categories={categories} />
          </Suspense>
          <nav aria-label="Main" className="hidden h-full xl:block">
            <ul className="flex h-full gap-[clamp(0.5rem,1.95vw,1.75rem)] whitespace-nowrap">
              {/* Wishlist sits with the icons on the right at this width. */}
              {nav.filter((item) => item.href !== "/wishlist").map((item) =>
                item.href === "/shop" && categories.length > 0 ? (
                  <ShopMenu key={item.href} label={item.label} categories={categories} />
                ) : (
                  <li key={item.href} className="flex items-center">
                    <Link href={item.href} className="text-[clamp(9px,1.04vw,0.9375rem)] font-semibold text-body underline-offset-[6px] decoration-2 decoration-pink hover:underline">
                      {item.label}
                    </Link>
                  </li>
                ),
              )}
            </ul>
          </nav>
        </div>

        <Logo />

        <nav aria-label="Account and cart" className="flex justify-end">
          <ul className="flex items-center gap-[clamp(0.375rem,1.4vw,1.25rem)]">
            <li>
              <Link href="/shop" aria-label="Search" className="hidden p-1 hover:text-ink sm:block">
                <svg aria-hidden viewBox="0 0 24 24" className="size-[clamp(14px,1.4vw,1.25rem)]" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
                  <circle cx="11" cy="11" r="6.5" />
                  <path d="m16 16 4 4" />
                </svg>
              </Link>
            </li>
            {/* On phones Wishlist is in the menu, keeping the logo centred. */}
            <li className="hidden sm:block">
              <Link href="/wishlist" aria-label="Wishlist" className="block p-1 hover:text-ink">
                <svg aria-hidden viewBox="0 0 24 24" className="size-[clamp(14px,1.4vw,1.25rem)]" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round">
                  <path d="M12 20s-7.5-4.6-7.5-10.1A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20Z" />
                </svg>
              </Link>
            </li>
            <li>
              <Link href="/account" aria-label="Account" className="block p-1 hover:text-ink">
                <svg aria-hidden viewBox="0 0 24 24" className="size-[clamp(14px,1.4vw,1.25rem)]" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4.5 20.5c1.2-3.8 4-5.5 7.5-5.5s6.3 1.7 7.5 5.5" />
                </svg>
              </Link>
            </li>
            <li>
              <Suspense fallback={<Link href="/cart" className="text-[clamp(9px,1.04vw,0.9375rem)] font-bold">Bag</Link>}>
                <BagLink />
              </Suspense>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}

/**
 * Desktop "Shop": hovering or tabbing in drops a panel of category photos under
 * the header. The item spans the header's height so the pointer never leaves it
 * on the way down to the panel.
 */
function ShopMenu({ label, categories }: { label: string; categories: NavCategory[] }) {
  return (
    <li className="group flex items-center">
      <Link href="/shop" className="flex items-center gap-1 text-[clamp(9px,1.04vw,0.9375rem)] font-semibold text-body underline-offset-[6px] decoration-2 decoration-pink hover:underline group-hover:underline">
        {label}
        <span aria-hidden className="text-[0.6rem] transition-transform duration-300 group-hover:rotate-180 group-focus-within:rotate-180">▾</span>
      </Link>
      <div className="invisible absolute inset-x-0 top-full -translate-y-2 opacity-0 transition-[opacity,translate,visibility] duration-300 ease-out motion-reduce:transition-none group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100">
        <div className="border-b-2 border-ink bg-paper">
          <div className="container-page flex items-start gap-12 py-10">
            <div className="flex w-48 shrink-0 flex-col items-start">
              <p className="title-card">Shop by category</p>
              <Link href="/shop" className="link-arrow mt-4">
                Shop all
              </Link>
            </div>
            <ul className="grid flex-1 grid-cols-[repeat(auto-fill,minmax(7rem,8.5rem))] gap-6">
              {categories.map((c) => (
                <li key={c.id}>
                  <Link href={`/shop/${c.slug}`} className="group/cat block">
                    <div className="relative aspect-[3/4] overflow-hidden bg-wash">
                      <CoverImage
                        publicId={c.imageUrl}
                        sizes="136px"
                        className="transition-transform duration-500 group-hover/cat:scale-105"
                      />
                    </div>
                    <p className="mt-2 text-sm font-semibold group-hover/cat:underline">{c.name}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </li>
  );
}
