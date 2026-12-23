import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth/server";

// Optimistic redirect only. Every protected page, Server Action and Route
// Handler still checks the session itself (TRD §8.2).
// Anything not listed here requires sign-in, so new routes fail closed.
const shop = auth.middleware({
  loginUrl: "/auth/sign-in",
  publicRoutes: [
    "/",
    "/shop",
    "/drop",
    "/drops",
    "/products",
    "/our-story",
    "/contact",
    "/policies",
    "/cart",
    "/auth/forgot-password",
    "/feedback",
    "/api/webhooks",
    "/api/cron",
    "/api/client-report",
    "/opengraph-image",
    "/icon",
    "/robots.txt",
    "/manifest.webmanifest",
    "/sitemap.xml",
  ],
});

// The admin has its own entrance, separate from customer sign-in.
const admin = auth.middleware({ loginUrl: "/admin/sign-in", publicRoutes: ["/admin/sign-in", "/admin/forgot-password"] });

export default function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  return path === "/admin" || path.startsWith("/admin/") ? admin(request) : shop(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|avif|ico|txt|xml)$).*)"],
};
