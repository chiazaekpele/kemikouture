"use server";

import { requireOwner } from "@/lib/auth/session";
import { signUpload, type UploadSignature } from "@/lib/cloudinary-sign";

// Signed Cloudinary uploads for the owner's site photography: home cover,
// category tiles and the Our story photo. Each kind uploads into its own folder.

const FOLDERS = { site: "kemikouture/site", categories: "kemikouture/categories" } as const;
export type UploadKind = keyof typeof FOLDERS;

export async function getSiteUploadSignature(kind: UploadKind): Promise<UploadSignature> {
  await requireOwner();
  const folder = FOLDERS[kind];
  if (!folder) return { error: "Unknown upload type." };
  return signUpload(folder, "Image uploads need the Cloudinary keys in the environment.");
}
