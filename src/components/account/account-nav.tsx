"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/account", label: "Overview" },
  { href: "/account/orders", label: "Orders" },
  { href: "/account/profile", label: "Profile & addresses" },
];

export function AccountNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Account" className="-mx-4 overflow-x-auto px-4">
      <ul className="flex gap-2 pb-1">
        {links.map((l) => {
          const active = l.href === "/account" ? pathname === l.href : pathname.startsWith(l.href);
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`label block whitespace-nowrap rounded-full border px-5 py-2.5 transition-colors ${active ? "border-ink bg-ink text-paper" : "border-rule text-body hover:border-ink hover:text-ink"}`}
              >
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function AccountNavFallback() {
  return (
    <ul className="flex gap-2 pb-1">
      {links.map((l) => (
        <li key={l.href}><Link href={l.href} className="label block whitespace-nowrap rounded-full border border-rule px-5 py-2.5 text-muted">{l.label}</Link></li>
      ))}
    </ul>
  );
}
