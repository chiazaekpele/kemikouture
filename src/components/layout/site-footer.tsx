import { cacheLife } from "next/cache";
import Link from "next/link";
import { getSiteCopy } from "@/lib/content/site-copy";
import { getSiteSettings } from "@/lib/settings";
import { Logo, Masthead } from "./logo";
import { site } from "@/lib/site";

const shopLinks = [
  { href: "/drop", label: "This drop" },
  { href: "/drops", label: "Past drops" },
  { href: "/shop", label: "Shop all" },
  { href: "/wishlist", label: "Wishlist" },
  { href: "/account/orders", label: "Track an order" },
];

const helpLinks = [
  { href: "/contact", label: "Contact" },
  { href: "/our-story", label: "Our story" },
  { href: "/policies/delivery", label: "Delivery" },
  { href: "/policies/returns", label: "Returns & exchanges" },
  { href: "/policies/privacy", label: "Privacy" },
  { href: "/policies/terms", label: "Terms of sale" },
];

export async function SiteFooter() {
  const [settings, copy] = await Promise.all([getSiteSettings(), getSiteCopy()]);
  const socials = [
    { label: "Instagram", href: settings.instagram },
    { label: "TikTok", href: settings.tiktok },
    { label: "Facebook", href: settings.facebook },
  ].filter((s): s is { label: string; href: string } => Boolean(s.href));

  return (
    <footer className="mt-24 bg-ink pb-[env(safe-area-inset-bottom,0px)] text-on-ink sm:mt-32">
      <div className="container-page grid gap-12 pb-12 pt-14 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo className="size-16" />
          {copy.footerTagline && <p className="cover-line mt-4 text-xl text-pink">{copy.footerTagline}</p>}
          {socials.length > 0 && (
            <ul className="mt-6 flex gap-5">
              {socials.map((s) => (
                <li key={s.label}>
                  <a href={s.href} className="text-sm font-semibold underline decoration-pink decoration-2 underline-offset-4 hover:text-pink" rel="noopener noreferrer" target="_blank">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <FooterColumn title="Shop" links={shopLinks} />
        <FooterColumn title="Help" links={helpLinks} />
      </div>
      <div className="container-page overflow-hidden [container-type:inline-size]">
        <Masthead className="-mb-[0.12em] text-paper" />
      </div>
      <div className="border-t border-white/20">
        <p className="container-page py-5 text-xs text-on-ink/70">
          © <CurrentYear /> {site.name}. All rights reserved.
        </p>
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <p className="text-sm font-bold text-pink">{title}</p>
      <ul className="mt-4 space-y-3 text-sm">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="hover:text-pink hover:underline">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Reading the clock during prerender needs a cache lifetime under Cache Components.
async function CurrentYear() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}
