"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const links = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/drops", label: "Drops" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/inventory", label: "Stock" },
  { href: "/admin/delivery", label: "Delivery fees" },
  { href: "/admin/content", label: "Site content" },
  { href: "/admin/pages", label: "Policy pages" },
  { href: "/admin/messages", label: "Messages" },
  { href: "/admin/health", label: "Site health" },
  { href: "/admin/settings", label: "Settings" },
];

const isActive = (href: string, pathname: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

/**
 * Admin menu: a hamburger in the header that slides the section list in from
 * the left. A modal <dialog> keeps focus inside; Escape, the backdrop or
 * choosing a section closes it.
 */
export function AdminMenu() {
  const ref = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const current = links.find((l) => isActive(l.href, pathname));

  useEffect(() => {
    ref.current?.close();
  }, [pathname]);

  const close = () => ref.current?.close();

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        aria-haspopup="dialog"
        aria-controls="admin-menu"
        className="-ml-2 flex items-center gap-2.5 p-2 text-paper hover:text-on-ink"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <path d="M3 7h18M3 12h18M3 17h12" />
        </svg>
        <span className="sr-only">Menu</span>
        {current && <span aria-hidden className="hidden text-sm text-rule sm:inline">{current.label}</span>}
      </button>

      <dialog
        id="admin-menu"
        ref={ref}
        aria-label="Admin menu"
        onClick={(e) => e.target === e.currentTarget && close()}
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(18rem,85vw)] max-w-none -translate-x-full overflow-y-auto overscroll-contain bg-paper p-0 pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] text-body shadow-[8px_0_40px_rgba(10,10,10,0.18)] transition-[translate,display,overlay] transition-discrete duration-300 ease-out backdrop:bg-body/0 backdrop:transition-[background-color,display,overlay] backdrop:transition-discrete backdrop:duration-300 open:translate-x-0 open:backdrop:bg-body/40 motion-reduce:transition-none starting:open:-translate-x-full starting:open:backdrop:bg-body/0"
      >
        <div className="flex items-center justify-between bg-ink px-4 py-3 text-paper">
          <span className="font-display text-lg">Admin</span>
          <button type="button" onClick={close} className="-mr-2 p-2 hover:text-on-ink" aria-label="Close menu" autoFocus>
            <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <nav aria-label="Admin" className="p-3">
          <ul className="space-y-1">
            {links.map((l) => {
              const active = isActive(l.href, pathname);
              return (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    onClick={close}
                    aria-current={active ? "page" : undefined}
                    className={`block rounded-none px-3 py-2.5 text-sm ${active ? "bg-ink text-paper" : "hover:bg-rule/50"}`}
                  >
                    {l.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </dialog>
    </>
  );
}
