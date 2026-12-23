import type { Metadata, Viewport } from "next";
import { Bodoni_Moda, Schibsted_Grotesk } from "next/font/google";
import { BootMark, WATCHDOG } from "@/components/watchdog";
import { site } from "@/lib/site";
import "./globals.css";

// Typography, set like a fashion magazine: Bodoni Moda, a high-contrast
// Didone close to the logo's KK, for the masthead, titles and italic cover
// lines; Schibsted Grotesk, a sturdy newspaper sans, for everything you read
// or tap.
const bodoni = Bodoni_Moda({
  variable: "--font-bodoni",
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  display: "swap",
});

const schibsted = Schibsted_Grotesk({
  variable: "--font-schibsted",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.name, template: `%s · ${site.name}` },
  description: site.description,
  openGraph: { siteName: site.name, type: "website", locale: "en_NG" },
};

// viewport-fit=cover lets the page paint under the notch (safe-area padding in
// globals.css keeps content clear of it); resizes-content makes the Android
// keyboard shrink the page so bottom buttons stay reachable.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#ffffff",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-NG" className={`${bodoni.variable} ${schibsted.variable} h-full antialiased`}>
      {/* No explicit <head>: Netlify inserts a comment at the top of it, which
          shifts anything written there and breaks hydration on every page.
          Metadata is hoisted by React and matched by attributes instead. */}
      <body className="flex min-h-full flex-col">
        <script dangerouslySetInnerHTML={{ __html: WATCHDOG }} />
        {children}
        <BootMark />
      </body>
    </html>
  );
}
