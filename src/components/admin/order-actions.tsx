"use client";

import { useActionState, useTransition } from "react";
import type { OrderStatus } from "@/generated/prisma/enums";
import { changeStatus, refundOrder, resolveAttention, saveNote, saveTracking, type ActionState } from "@/lib/admin/order-actions";
import { STATUS_LABEL } from "@/lib/orders/status";
import { Field } from "./ui";

function Result({ state }: { state: ActionState }) {
  if (state.error) return <p role="alert" className="text-sm text-danger">{state.error}</p>;
  if (state.ok) return <p role="status" className="text-sm text-success">Saved.</p>;
  return null;
}

export function StatusActions({ orderNumber, next }: { orderNumber: string; next: OrderStatus[] }) {
  const [state, action, pending] = useActionState(changeStatus, {});
  const forward = next.filter((s) => s !== "CANCELLED");
  return (
    <div className="space-y-6">
      {forward.map((to) => (
        <form key={to} action={action} className="space-y-3">
          <input type="hidden" name="orderNumber" value={orderNumber} />
          <input type="hidden" name="to" value={to} />
          {to === "DISPATCHED" && (
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Courier" name="courierName" placeholder="e.g. GIG Logistics" />
              <Field label="Tracking number" name="trackingNumber" />
              <Field label="Tracking link" name="trackingUrl" placeholder="https://…" />
            </div>
          )}
          <Field label="Note (optional)" name="note" />
          <button className="btn-primary" disabled={pending}>Mark as {STATUS_LABEL[to].toLowerCase()}</button>
        </form>
      ))}
      {next.includes("CANCELLED") && (
        <details className="border-t border-rule pt-4">
          <summary className="cursor-pointer text-sm text-danger">Cancel this order…</summary>
          <form action={action} className="mt-4 space-y-3">
            <input type="hidden" name="orderNumber" value={orderNumber} />
            <input type="hidden" name="to" value="CANCELLED" />
            <Field label="Reason" name="note" required />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="restock" defaultChecked className="size-4 accent-ink" /> Return items to stock
            </label>
            <p className="text-xs text-muted">Cancelling doesn’t refund the customer. Issue the refund separately.</p>
            <button className="btn border border-danger text-danger hover:bg-danger hover:text-paper" disabled={pending}>Cancel order</button>
          </form>
        </details>
      )}
      <Result state={state} />
    </div>
  );
}

export function TrackingForm({ orderNumber, courierName, trackingNumber, trackingUrl }: { orderNumber: string; courierName: string; trackingNumber: string; trackingUrl: string }) {
  const [state, action, pending] = useActionState(saveTracking, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="orderNumber" value={orderNumber} />
      <Field label="Courier" name="courierName" defaultValue={courierName} />
      <Field label="Tracking number" name="trackingNumber" defaultValue={trackingNumber} />
      <Field label="Tracking link" name="trackingUrl" defaultValue={trackingUrl} placeholder="https://…" />
      <div className="flex items-center gap-3">
        <button className="btn-secondary px-4 py-2" disabled={pending}>Save tracking</button>
        <Result state={state} />
      </div>
    </form>
  );
}

export function NoteForm({ orderNumber }: { orderNumber: string }) {
  const [state, action, pending] = useActionState(saveNote, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="orderNumber" value={orderNumber} />
      <label className="block">
        <span className="label mb-2 block text-ink-soft">Internal note</span>
        <textarea name="note" rows={3} className="input text-sm" placeholder="Only visible to you" />
      </label>
      <div className="flex items-center gap-3">
        <button className="btn-secondary px-4 py-2" disabled={pending}>Add note</button>
        <Result state={state} />
      </div>
    </form>
  );
}

export function ResolveAttentionButton({ orderNumber }: { orderNumber: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" className="btn-secondary px-4 py-2" disabled={pending} onClick={() => start(() => resolveAttention(orderNumber))}>
      Mark as resolved
    </button>
  );
}

export function RefundForm({ orderNumber, remainingKobo }: { orderNumber: string; remainingKobo: number }) {
  const [state, action, pending] = useActionState(refundOrder, {});
  return (
    <form
      action={action}
      onSubmit={(e) => {
        const amount = new FormData(e.currentTarget).get("amount");
        if (!confirm(`Refund ₦${amount} to the customer? This sends money back through the payment provider.`)) e.preventDefault();
      }}
      className="space-y-3"
    >
      <input type="hidden" name="orderNumber" value={orderNumber} />
      <Field label="Amount (₦)" name="amount" inputMode="decimal" defaultValue={String(remainingKobo / 100)} hint={`Up to ₦${(remainingKobo / 100).toLocaleString("en-NG")}`} />
      <Field label="Reason" name="reason" />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="restock" className="size-4 accent-ink" /> Items have come back, so return them to stock
      </label>
      <div className="flex items-center gap-3">
        <button className="btn border border-danger text-danger hover:bg-danger hover:text-paper px-4 py-2" disabled={pending}>Issue refund</button>
        {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
        {state.ok && <p role="status" className="text-sm text-success">Refund issued.</p>}
      </div>
    </form>
  );
}
