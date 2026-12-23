// Product images are stored as Cloudinary public IDs (TRD §6.4).
// Development fixtures use "sample:<label>" IDs, rendered as labelled placeholders.

export const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "";

export function isSampleImage(publicId: string) {
  return publicId.startsWith("sample:") || !cloudName;
}

export function cloudinaryUrl(publicId: string, width: number, quality: number | "auto" = "auto") {
  return `https://res.cloudinary.com/${cloudName}/image/upload/f_auto,q_${quality},c_limit,w_${width}/${publicId}`;
}
