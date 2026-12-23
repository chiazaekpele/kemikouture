import Image from "next/image";
import { isSampleImage } from "@/lib/images";

/**
 * Owner-uploaded photo filling its (relative) parent. Until a photo is uploaded
 * a soft gradient stands in, so layouts look finished without placeholders.
 */
export function CoverImage({
  publicId,
  sizes,
  alt = "",
  priority,
  className = "",
  fallback = "bg-wash",
}: {
  publicId: string | null | undefined;
  sizes: string;
  alt?: string;
  priority?: boolean;
  className?: string;
  fallback?: string;
}) {
  if (!publicId || isSampleImage(publicId)) return <div aria-hidden className={`absolute inset-0 ${fallback} ${className}`} />;
  return <Image src={publicId} alt={alt} fill sizes={sizes} priority={priority} className={`object-cover ${className}`} />;
}
