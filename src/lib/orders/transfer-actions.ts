"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireCustomer } from "@/lib/auth/session";
import { signUpload, type UploadSignature } from "@/lib/cloudinary-sign";
import { rateLimit } from "@/lib/rate-limit";
import { submitTransfer, TransferError } from "./transfer";

const receiptFolder = (customerId: string) => `kemikouture/receipts/${customerId}`;

/** Lets a signed-in customer upload a receipt screenshot into their own folder. */
export async function getReceiptUploadSignature(): Promise<UploadSignature> {
  const { customer } = await requireCustomer();
  if (!(await rateLimit(`receipt:${customer.id}`, 20, 3600))) return { error: "Too many uploads. Please wait a little and try again." };
  return signUpload(receiptFolder(customer.id), "Receipt uploads aren’t available right now. Send your receipt on WhatsApp instead.");
}

export type TransferState = { error?: string; fieldErrors?: Partial<Record<"payerReference" | "receipt", string>> };

export async function sendTransferDetails(_prev: TransferState, formData: FormData): Promise<TransferState> {
  const { customer } = await requireCustomer();
  if (!(await rateLimit(`transfer:${customer.id}`, 10, 600))) return { error: "Too many attempts. Please wait a few minutes." };
  const parsed = z
    .object({
      reference: z.string().min(1).max(80),
      payerReference: z.string().trim().min(4, "Enter the reference from your bank app or receipt").max(80),
      receiptImageId: z.string().trim().max(300).optional(),
      receiptRequired: z.literal("1").optional(),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: issue.message, fieldErrors: issue.path[0] === "payerReference" ? { payerReference: issue.message } : undefined };
  }
  const d = parsed.data;
  const receipt = d.receiptImageId || null;
  if (receipt && !receipt.startsWith(`${receiptFolder(customer.id)}/`)) return { error: "That receipt upload didn’t work. Please upload it again." };
  if (d.receiptRequired && !receipt) return { error: "Upload a screenshot of your receipt.", fieldErrors: { receipt: "Upload a screenshot of your receipt." } };
  try {
    await submitTransfer({ customerId: customer.id, reference: d.reference, payerReference: d.payerReference, receiptImageId: receipt });
  } catch (err) {
    if (err instanceof TransferError) return { error: err.message };
    throw err;
  }
  revalidatePath(`/checkout/confirmation/${d.reference}`);
  return {};
}
