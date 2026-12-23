"use client";

import { useActionState, useState } from "react";
import { uploadPhoto } from "@/lib/cloudinary-upload";
import { formatNaira } from "@/lib/money";
import { PHOTO_ACCEPT } from "@/lib/photo-formats";
import { getReceiptUploadSignature, sendTransferDetails, type TransferState } from "@/lib/orders/transfer-actions";

type Bank = { bankName: string; accountNumber: string; accountName: string };

/**
 * Step 1 shows the owner's bank details and the exact amount; step 2 takes the
 * transfer reference and a receipt screenshot. Sending them puts the order in
 * the owner's queue and the page then offers the WhatsApp message.
 */
export function TransferPanel({
  reference,
  orderNumber,
  amount,
  bank,
  payBy,
  uploadsEnabled,
}: {
  reference: string;
  orderNumber: string;
  amount: number;
  bank: Bank;
  payBy: string;
  uploadsEnabled: boolean;
}) {
  const [state, action, pending] = useActionState<TransferState, FormData>(sendTransferDetails, {});
  const [receipt, setReceipt] = useState<{ id: string; preview: string } | null>(null);
  const [uploading, setUploading] = useState(0);
  const [uploadError, setUploadError] = useState("");

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadError("");
    setUploading(1);
    const result = await uploadPhoto(file, getReceiptUploadSignature, (p) => setUploading(Math.max(1, p)));
    setUploading(0);
    if ("error" in result) return setUploadError(result.error);
    if (receipt) URL.revokeObjectURL(receipt.preview);
    setReceipt({ id: result.publicId, preview: URL.createObjectURL(file) });
  }

  return (
    <div>
      <h1 className="title-page">Pay by bank transfer</h1>
      <p className="mt-3 text-muted">
        Order <span className="font-semibold text-body">{orderNumber}</span>. Your pieces are held until {payBy}. Pay before then so they don’t go back on sale.
      </p>

      <section aria-labelledby="step-1" className="mt-10">
        <h2 id="step-1" className="title-card"><span className="figures">1.</span> Transfer to this account</h2>
        <dl className="mt-4 divide-y divide-ink/15 border-y-2 border-ink text-sm">
          <Row label="Bank" value={bank.bankName} />
          <Row label="Account number" value={bank.accountNumber} copy figures />
          <Row label="Account name" value={bank.accountName} />
          <Row label="Amount" value={formatNaira(amount)} copy={String(amount / 100)} figures strong />
        </dl>
        <p className="mt-3 text-sm text-muted">Send the exact amount in one transfer.</p>
      </section>

      <section aria-labelledby="step-2" className="mt-10">
        <h2 id="step-2" className="title-card"><span className="figures">2.</span> Send us your proof of payment</h2>
        <form action={action} className="mt-4 space-y-6" noValidate>
          <input type="hidden" name="reference" value={reference} />
          {uploadsEnabled && <input type="hidden" name="receiptRequired" value="1" />}
          <input type="hidden" name="receiptImageId" value={receipt?.id ?? ""} />

          <label className="block">
            <span className="label mb-2 block text-ink-soft">Transfer reference</span>
            <input name="payerReference" className="input" autoComplete="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="send" aria-invalid={!!state.fieldErrors?.payerReference} />
            <span className={`mt-1 block text-xs ${state.fieldErrors?.payerReference ? "text-danger" : "text-muted"}`}>
              {state.fieldErrors?.payerReference ?? "In your bank app or SMS receipt, usually called Transaction ID, Session ID or Reference."}
            </span>
          </label>

          {uploadsEnabled && (
            <div>
              <span className="label mb-2 block text-ink-soft">Receipt screenshot</span>
              {receipt ? (
                <div className="flex items-start gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of the file just picked */}
                  <img src={receipt.preview} alt="Your receipt" className="h-40 w-auto border border-ink/20 object-contain" />
                  <label className="cursor-pointer text-sm font-bold underline underline-offset-4">
                    Change
                    <input type="file" accept={PHOTO_ACCEPT} onChange={onFile} className="sr-only" />
                  </label>
                </div>
              ) : (
                <label className={`flex min-h-24 cursor-pointer items-center justify-center border-2 border-dashed p-4 text-center text-sm ${state.fieldErrors?.receipt ? "border-danger" : "border-ink/30"} hover:border-ink`}>
                  {uploading ? `Uploading… ${uploading}%` : "Tap to upload your receipt"}
                  <input type="file" accept={PHOTO_ACCEPT} onChange={onFile} className="sr-only" disabled={uploading > 0} />
                </label>
              )}
              {(uploadError || state.fieldErrors?.receipt) && <p className="mt-1 text-xs text-danger">{uploadError || state.fieldErrors?.receipt}</p>}
            </div>
          )}

          {state.error && !state.fieldErrors && <p role="alert" className="text-sm text-danger">{state.error}</p>}
          <button className="btn-pink w-full sm:w-auto" disabled={pending || uploading > 0}>
            {pending ? "Sending…" : "I’ve paid. Send my details"}
          </button>
        </form>
      </section>
    </div>
  );
}

function Row({ label, value, copy, figures, strong }: { label: string; value: string; copy?: boolean | string; figures?: boolean; strong?: boolean }) {
  const [copied, setCopied] = useState(false);
  const text = typeof copy === "string" ? copy : value;
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <dt className="text-muted">{label}</dt>
      <dd className={`flex items-center gap-3 text-right ${figures ? "figures" : ""} ${strong ? "text-lg font-black" : "font-semibold"}`}>
        {value}
        {copy && (
          <button
            type="button"
            className="min-h-9 border border-ink px-2.5 text-xs font-bold"
            onClick={() => navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}
          >
            {copied ? "Copied" : "Copy"}
          </button>
        )}
      </dd>
    </div>
  );
}
