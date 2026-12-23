import { z } from "zod";

/** Optional Cloudinary public ID that must sit in the given folder; "" becomes null. */
export const imageId = (folder: string) =>
  z
    .string()
    .trim()
    .max(300)
    .refine((v) => v === "" || new RegExp(`^${folder}/[\\w/-]+$`).test(v), "Unexpected image id")
    .optional()
    .transform((v) => v || null);
