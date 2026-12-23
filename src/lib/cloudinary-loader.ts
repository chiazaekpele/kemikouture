"use client";

import { cloudinaryUrl } from "./images";

// next/image loader: Cloudinary does the resizing and format negotiation.
export default function cloudinaryLoader({
  src,
  width,
  quality,
}: {
  src: string;
  width: number;
  quality?: number;
}) {
  // Files served from the site itself come in one size; the width is passed only so Next.js sees it was used.
  if (src.startsWith("/")) return `${src}?w=${width}`;
  if (src.startsWith("http")) return src;
  return cloudinaryUrl(src, width, quality ?? "auto");
}
