// Which photos can be uploaded (products and site images). Read by
// the file pickers, the browser-side check, and the signed Cloudinary upload,
// which enforces it even if someone bypasses the site. GIF and SVG are left
// out on purpose: animated product photos look cheap, and an SVG can carry
// script. Photos are shown to shoppers as AVIF/WebP/JPEG by Cloudinary
// (f_auto), so the stored format doesn't matter beyond this.

/** Cloudinary's `allowed_formats` (file extensions). HEIC/HEIF are iPhone photos. */
export const ALLOWED_FORMATS = ["jpg", "jpeg", "png", "webp", "heic", "heif"] as const;

/** For `<input type="file" accept>`; extensions too, since some phones give HEIC no MIME type. */
export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif";

const MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);

export function isAllowedPhoto(file: File) {
  if (MIME.has(file.type)) return true;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return (!file.type || file.type === "application/octet-stream") && (ALLOWED_FORMATS as readonly string[]).includes(ext);
}

export const PHOTO_FORMAT_ERROR = "Please upload a JPEG, PNG, WebP or HEIC photo.";
