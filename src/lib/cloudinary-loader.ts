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
  if (src.startsWith("/") || src.startsWith("http")) return src;
  return cloudinaryUrl(src, width, quality ?? "auto");
}
