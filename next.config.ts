import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";
// HTTPS-only headers apply to real deployments, not local `next start` over http.
const isHttpsDeploy = Boolean(process.env.VERCEL_ENV);

// Content Security Policy (TRD §12). Prerendered pages can't carry per-request
// nonces, so inline scripts are allowed but every external origin is pinned.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"} https://va.vercel-scripts.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://res.cloudinary.com",
  "media-src 'self' https://res.cloudinary.com",
  "font-src 'self'",
  "connect-src 'self' https://api.cloudinary.com https://vitals.vercel-insights.com",
  "frame-ancestors 'none'",
  "form-action 'self' https://checkout.paystack.com",
  "base-uri 'self'",
  "object-src 'none'",
  ...(isHttpsDeploy ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self)" },
  ...(isHttpsDeploy ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }] : []),
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  images: {
    loader: "custom",
    loaderFile: "./src/lib/cloudinary-loader.ts",
  },
  async headers() {
    // Pages with customer or admin details: never indexed, cached or archived
    // by search engines, even if someone links to them.
    const privateHeaders = [
      { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet" },
      { key: "Cache-Control", value: "private, no-store" },
    ];
    return [
      { source: "/:path*", headers: securityHeaders },
      ...["/admin", "/admin/:path*", "/account", "/account/:path*", "/auth/:path*", "/checkout", "/checkout/:path*", "/dream-closet", "/dev/:path*", "/api/:path*"].map(
        (source) => ({ source, headers: privateHeaders }),
      ),
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
