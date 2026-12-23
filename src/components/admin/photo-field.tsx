"use client";

import { useState } from "react";
import { ProductImage } from "@/components/product/product-image";
import { uploadPhoto } from "@/lib/cloudinary-upload";
import { getSiteUploadSignature, type UploadKind } from "@/lib/admin/upload-actions";
import { PHOTO_ACCEPT } from "@/lib/photo-formats";

/**
 * Upload one photo to Cloudinary and submit its public ID with the form as
 * `name`, or hand it to `onChange` when the photo is part of a larger value.
 */
export function PhotoField({
  name,
  label,
  kind,
  initial,
  hint,
  className = "",
  onChange,
}: {
  name?: string;
  label: string;
  kind: UploadKind;
  initial?: string | null;
  hint?: string;
  className?: string;
  onChange?: (publicId: string) => void;
}) {
  const [value, setValueState] = useState(initial ?? "");
  const setValue = (v: string) => {
    setValueState(v);
    onChange?.(v);
  };
  const [progress, setProgress] = useState<number | null>(null);
  const uploading = progress !== null;
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File | undefined) {
    if (!file) return;
    setError(null);
    setProgress(0);
    const result = await uploadPhoto(file, () => getSiteUploadSignature(kind), setProgress);
    setProgress(null);
    if ("error" in result) setError(result.error);
    else setValue(result.publicId);
  }

  return (
    <div className={className}>
      {name && <input type="hidden" name={name} value={value} />}
      <p className="mb-1.5 text-[0.8125rem] font-medium tracking-wide text-ink-soft">{label}</p>
      <div className="flex flex-wrap items-end gap-4">
        {value && <div className="w-28"><ProductImage publicId={value} alt="" sizes="112px" /></div>}
        <label className="btn-secondary cursor-pointer px-4 py-2">
          {uploading ? `Uploading ${progress}%` : value ? "Replace photo" : "Upload photo"}
          <input type="file" accept={PHOTO_ACCEPT} className="sr-only" onChange={(e) => upload(e.target.files?.[0])} disabled={uploading} />
        </label>
        {value && <button type="button" className="text-sm underline" onClick={() => setValue("")}>Remove</button>}
      </div>
      {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      {value && <p className="mt-1.5 text-xs text-muted">Save to apply the change.</p>}
    </div>
  );
}
