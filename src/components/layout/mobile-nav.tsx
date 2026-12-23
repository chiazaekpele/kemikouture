"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CoverImage } from "@/components/content/cover-image";

type NavItem = { href: string; label: string };
export type NavCategory = { id: string; name: string; slug: string; imageUrl: string | null };

/**
 * Phone menu: a sheet that drops from under the header, only as tall as its
 * contents, with the page dimmed behind. Links are set like contents-page
 * headlines and settle in one after another; category photos sit in a
 * swipeable row.
 */
export function MobileNav({ items, categories }: { items: NavItem[]; categories: NavCategory[] }) {
  const pathname = usePathname();
  // The menu is open only for the page it was opened on, so navigating closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const button = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(64);

  useEffect(() => {
    if (!open) return;
    // The sheet starts just below the header, wherever the header sits now
    // (under the banner at the top of the page, or stuck to the top).
    setTop(button.current?.closest("header")?.getBoundingClientRect().bottom ?? 64);
    sheet.current?.querySelector("a")?.focus({ preventScroll: true });
    const opener = button.current;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenOn(null);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      opener?.focus({ preventScroll: true });
    };
  }, [open]);

  const links = [...items, { href: "/contact", label: "Contact" }];

  return (
    <div className="xl:hidden">
      <button
        ref={button}
        type="button"
        className="-ml-1 flex size-9 items-center justify-center"
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? "Close menu" : "Menu"}
        onClick={() => setOpenOn(open ? null : pathname)}
      >
        <span aria-hidden className="relative block h-3.5 w-5">
          <span className={`absolute left-0 h-[2px] w-5 bg-current transition-[top,rotate] duration-300 ${open ? "top-1/2 rotate-45" : "top-0"}`} />
          <span className={`absolute left-0 top-1/2 h-[2px] w-5 -translate-y-1/2 bg-current transition-opacity duration-200 ${open ? "opacity-0" : ""}`} />
          <span className={`absolute left-0 h-[2px] bg-current transition-[top,bottom,width,rotate] duration-300 ${open ? "top-1/2 w-5 -rotate-45" : "bottom-0 w-3.5"}`} />
        </span>
      </button>
      {/* Portalled to <body>: the header's backdrop blur would otherwise trap
          these fixed layers inside the header's own box. */}
      {open &&
        createPortal(
          <>
            <div
              aria-hidden
              onClick={() => setOpenOn(null)}
              style={{ top }}
              className="fixed inset-x-0 bottom-0 z-40 bg-body/40 transition-opacity duration-300 starting:opacity-0"
            />
            <div
              ref={sheet}
              id="mobile-menu"
              style={{ top, maxHeight: `calc(100dvh - ${top}px - 2rem)` }}
              className="fixed inset-x-0 z-50 overflow-y-auto overscroll-contain border-b-2 border-ink bg-paper pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] transition-[translate,opacity] duration-300 ease-out starting:-translate-y-4 starting:opacity-0"
            >
              <nav aria-label="Main" className="px-4 pb-8 pt-4">
                <ul className="divide-y divide-ink/15">
                  {links.map((item, i) => {
                    const current = pathname === item.href || pathname.startsWith(`${item.href}/`);
                    return (
                      <li key={item.href} className="motion-safe:rise-in" style={{ animationDelay: `${60 + i * 50}ms` }}>
                        <Link
                          href={item.href}
                          aria-current={current ? "page" : undefined}
                          className="group flex items-center justify-between py-4"
                        >
                          <span className={`font-display text-3xl font-black tracking-[-0.02em] ${current ? "italic underline decoration-pink decoration-4 underline-offset-4" : ""}`}>{item.label}</span>
                          <span aria-hidden className="text-xl transition-transform group-hover:translate-x-1">→</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>

              {categories.length > 0 && (
                <section
                  aria-label="Shop by category"
                  className="motion-safe:rise-in pb-8"
                  style={{ animationDelay: `${60 + links.length * 50}ms` }}
                >
                  <ul className="flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none]">
                    {categories.map((c) => (
                      <li key={c.id} className="w-24 shrink-0 snap-start">
                        <Link href={`/shop/${c.slug}`} className="group block">
                          <div className="relative aspect-[3/4] overflow-hidden bg-wash">
                            <CoverImage
                              publicId={c.imageUrl}
                              sizes="96px"
                              className="transition-transform duration-500 group-hover:scale-105"
                            />
                          </div>
                          <p className="mt-2 text-sm font-semibold">{c.name}</p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </>,
          document.body,
        )}
    </div>
  );
}
