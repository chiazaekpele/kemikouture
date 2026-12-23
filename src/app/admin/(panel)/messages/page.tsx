import { Suspense } from "react";
import { HandledToggle } from "@/components/admin/content-forms";
import { PageHeader } from "@/components/admin/ui";
import { requireOwner } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata = { title: "Messages" };

const dateFmt = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export default function MessagesPage() {
  return (
    <>
      <PageHeader title="Messages" />
      <Suspense fallback={<p className="text-muted">Loading…</p>}><Messages /></Suspense>
    </>
  );
}

async function Messages() {
  await requireOwner();
  const messages = await db.contactMessage.findMany({ orderBy: [{ handledAt: { sort: "asc", nulls: "first" } }, { createdAt: "desc" }], take: 100 });
  if (messages.length === 0) return <p className="text-muted">No messages yet.</p>;
  return (
    <ul className="space-y-4">
      {messages.map((m) => (
        <li key={m.id} className={`rounded-none border bg-white p-5 ${m.handledAt ? "border-rule opacity-70" : "border-ink"}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <p className="font-semibold">{m.subject || "Message"} <span className="font-normal text-muted">from {m.name}</span></p>
            <p className="text-xs text-muted">{dateFmt.format(m.createdAt)}</p>
          </div>
          <p className="mt-1 text-sm">
            <a href={`mailto:${m.email}`} className="underline">{m.email}</a>
            {m.phone && <> · <a href={`tel:${m.phone}`} className="underline">{m.phone}</a></>}
            {m.orderRef && <> · Order {m.orderRef}</>}
          </p>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed">{m.message}</p>
          <div className="mt-3"><HandledToggle id={m.id} handled={Boolean(m.handledAt)} /></div>
        </li>
      ))}
    </ul>
  );
}
