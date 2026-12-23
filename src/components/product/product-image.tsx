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
 * 4:5 product image (TRD §6.4). Sample fixtures and missing images render a
 * clearly labelled placeholder so they can't be mistaken for real photography.
 */
export function ProductImage({ publicId, alt, sizes, priority, className = "" }: Props) {
  if (!publicId || isSampleImage(publicId)) {
    return (
      <div
        role="img"
        aria-label={`${alt} (sample image)`}
        className={`relative flex aspect-[4/5] items-end bg-gradient-to-br from-wash via-lilac/50 to-butter/70 ${className}`}
      >
        <span className="m-3 bg-paper px-2 py-1 text-[10px] font-bold text-ink">Sample image</span>
      </div>
    );
  }
  return (
    <div className={`relative aspect-[4/5] overflow-hidden bg-wash ${className}`}>
      <Image src={publicId} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
    </div>
  );
}
