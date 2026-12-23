// Fixed brand details. Contact details and social links are edited by the
// owner in Admin → Settings (see lib/settings.ts).

export const site = {
  name: "Kemikouture",
  description:
    "Kemikouture sells affordable thrift and new women's clothing: dresses, tops, skirts and more, released in drops.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
};

export const mainNav = [
  { href: "/drop", label: "This drop" },
  { href: "/shop", label: "Shop all" },
  { href: "/our-story", label: "Our story" },
  { href: "/wishlist", label: "Wishlist" },
] as const;
