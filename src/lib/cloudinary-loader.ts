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
  // Placeholder photos served from the site itself come in two sizes: a
  // 640px copy (name-640.webp) for phones and the full one for larger screens.
  if (src.startsWith("/")) return width <= 640 && src.endsWith(".webp") ? src.replace(/\.webp$/, "-640.webp") : `${src}?w=${width}`;
  if (src.startsWith("http")) return src;
  return cloudinaryUrl(src, width, quality ?? "auto");
}
