import { site } from "./site";

// Product images are stored as Cloudinary public IDs (TRD §6.4). Placeholder
// fixtures use "sample:<label>" IDs (shown as a gradient) or a path to one of
// her own photos kept in /public/placeholders (served as is).

export const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "";

const isLocal = (publicId: string) => publicId.startsWith("/");

export function isSampleImage(publicId: string) {
  return publicId.startsWith("sample:") || (!cloudName && !isLocal(publicId));
}

export function cloudinaryUrl(publicId: string, width: number, quality: number | "auto" = "auto") {
  if (isLocal(publicId)) return `${site.url}${publicId}`;
  return `https://res.cloudinary.com/${cloudName}/image/upload/f_auto,q_${quality},c_limit,w_${width}/${publicId}`;
}
