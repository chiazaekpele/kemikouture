"use client";

import type { UploadSignature } from "./cloudinary-sign";
import { isAllowedPhoto, PHOTO_FORMAT_ERROR } from "./photo-formats";

// Browser → Cloudinary upload (admin photos), built for phones on slow or
// patchy connections: photos are shrunk before sending, progress is reported,
// and a stalled upload stops with a clear message instead of spinning forever.

const MAX_EDGE = 2400; // px on the long edge; plenty for full-width photos
const KEEP_UNDER = 1.5 * 1024 * 1024; // already-small files go as they are
const STALL_MS = 60_000; // no upload progress for this long = give up

export type UploadResult = { publicId: string } | { error: string };

/** Resize large photos to a high-quality JPEG; anything the browser can't decode (e.g. HEIC in Chrome) goes as is. */
export async function shrinkPhoto(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= KEEP_UNDER) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffffff"; // transparent PNGs get a white background, not black
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

/** Upload one photo with a signature from the server, reporting progress from 0 to 100. */
export async function uploadPhoto(
  file: File,
  sign: () => Promise<UploadSignature>,
  onProgress?: (percent: number) => void,
): Promise<UploadResult> {
  if (!isAllowedPhoto(file)) return { error: `${file.name}: ${PHOTO_FORMAT_ERROR}` };
  let sig: UploadSignature;
  try {
    sig = await sign();
  } catch {
    return { error: "We couldn’t start the upload. Check your connection and try again." };
  }
  if (!("signature" in sig)) return { error: sig.error };

  const photo = await shrinkPhoto(file);
  if (photo.size > 10 * 1024 * 1024) return { error: `${file.name} is over 10 MB. Try a smaller photo or a screenshot of it.` };

  const result = await send(sig, "image", photo, file.name.replace(/\.\w+$/, photo === file ? "$&" : ".jpg"), onProgress);
  if ("error" in result) return { error: result.formatError ? `${file.name}: ${PHOTO_FORMAT_ERROR}` : result.error };
  return { publicId: result.publicId };
}

type Sent =
  | { publicId: string; width: number; height: number; format?: string; codec?: string; bytes?: number }
  | { error: string; formatError?: boolean };

function send(
  sig: Extract<UploadSignature, { signature: string }>,
  resource: "image" | "video",
  file: Blob,
  filename: string,
  onProgress?: (percent: number) => void,
): Promise<Sent> {
  const body = new FormData();
  body.append("file", file, filename);
  body.append("api_key", sig.apiKey);
  body.append("timestamp", String(sig.timestamp));
  body.append("folder", sig.folder);
  body.append("allowed_formats", sig.allowedFormats);
  body.append("signature", sig.signature);

  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    let stall: ReturnType<typeof setTimeout>;
    const watch = () => {
      clearTimeout(stall);
      stall = setTimeout(() => xhr.abort(), STALL_MS);
    };
    const done = (result: Sent) => {
      clearTimeout(stall);
      resolve(result);
    };
    xhr.open("POST", `https://api.cloudinary.com/v1_1/${sig.cloudName}/${resource}/upload`);
    xhr.upload.onprogress = (e) => {
      watch();
      if (e.lengthComputable) onProgress?.(Math.min(99, Math.round((e.loaded / e.total) * 100)));
    };
    xhr.onload = () => {
      try {
        const json = JSON.parse(xhr.responseText) as {
          public_id?: string;
          width?: number;
          height?: number;
          format?: string;
          bytes?: number;
          video?: { codec?: string };
          error?: { message: string };
        };
        if (xhr.status < 300 && json.public_id) {
          onProgress?.(100);
          return done({
            publicId: json.public_id,
            width: json.width ?? 0,
            height: json.height ?? 0,
            format: json.format,
            codec: json.video?.codec,
            bytes: json.bytes,
          });
        }
        const message = json.error?.message ?? "";
        done(/format/i.test(message) ? { error: message, formatError: true } : { error: message || "Upload failed. Please try again." });
      } catch {
        done({ error: "Upload failed. Please try again." });
      }
    };
    xhr.onerror = () => done({ error: "The connection dropped during the upload. Please try again." });
    xhr.onabort = () => done({ error: "The upload stalled, so we stopped it. Check your connection and try again." });
    watch();
    xhr.send(body);
  });
}

/** Rejects if `promise` takes longer than `ms`, so a stuck save never leaves the button spinning. */
export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Timed out")), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}
