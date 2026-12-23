import Image from "next/image";
import { isSampleImage } from "@/lib/images";

type Props = {
  publicId: string | undefined;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
};

/**
 * 4:5 product image (TRD §6.4). Placeholder fixtures and missing images show a
 * soft gradient in the photo's place.
 */
export function ProductImage({ publicId, alt, sizes, priority, className = "" }: Props) {
  if (!publicId || isSampleImage(publicId)) {
    return (
      <div {...(alt ? { role: "img", "aria-label": alt } : { "aria-hidden": true })} className={`relative aspect-[4/5] bg-gradient-to-br from-wash via-lilac/50 to-butter/70 ${className}`} />
    );
  }
  return (
    <div className={`relative aspect-[4/5] overflow-hidden bg-wash ${className}`}>
      <Image src={publicId} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
    </div>
  );
}
