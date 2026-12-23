import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

// The admin isn't listed: robots.txt is public, and naming the admin path here
// would advertise it. Private pages are kept out of search engines by the
// X-Robots-Tag header in next.config.ts instead, which also covers /admin.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/account", "/checkout", "/cart", "/api", "/auth"] }],
    sitemap: `${site.url}/sitemap.xml`,
  };
}
