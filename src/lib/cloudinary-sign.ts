import "server-only";
import { createHash } from "node:crypto";
import { ALLOWED_FORMATS } from "./photo-formats";

/** Short-lived signature for a direct browser → Cloudinary upload. */
export type UploadSignature =
  | { error: string }
  | { cloudName: string; apiKey: string; timestamp: number; folder: string; allowedFormats: string; signature: string };

/**
 * Signs an upload into `folder`, limited to `formats` (photos unless told otherwise). Every
 * signed parameter must be sent with the upload, so the browser can't change
 * the folder or the formats. Callers check who is uploading first.
 */
export function signUpload(
  folder: string,
  unavailable = "Photo uploads aren’t available right now.",
  formats: readonly string[] = ALLOWED_FORMATS,
): UploadSignature {
  const secret = process.env.CLOUDINARY_API_SECRET;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  if (!secret || !apiKey || !cloudName) return { error: unavailable };
  const timestamp = Math.floor(Date.now() / 1000);
  const allowedFormats = formats.join(",");
  // Cloudinary signs the parameters sorted alphabetically.
  const signature = createHash("sha1")
    .update(`allowed_formats=${allowedFormats}&folder=${folder}&timestamp=${timestamp}${secret}`)
    .digest("hex");
  return { cloudName, apiKey, timestamp, folder, allowedFormats, signature };
}
