"use client";

import { useActionState, useState, useTransition } from "react";
import { deleteDrop, releaseDrop, saveDrop, unreleaseDrop, type DropActionState } from "@/lib/admin/drop-actions";
import { Field } from "./ui";

function Result({ state }: { state: DropActionState }) {
  if (state.error) return <p role="alert" className="text-sm text-danger">{state.error}</p>;
  if (state.message) return <p role="status" className="text-sm text-success">{state.message}</p>;
  if (state.ok) return <p role="status" className="text-sm text-success">Saved.</p>;
  return null;
}

type Drop = { id: string; number: number; title: string | null; liveAtInput: string };

export function DropForm({ drop, nextNumber }: { drop?: Drop; nextNumber?: number }) {
  const [state, action, pending] = useActionState(saveDrop, {});
  return (
    <form action={action} className="grid gap-4 f-sm:grid-cols-3">
      {drop && <input type="hidden" name="id" value={drop.id} />}
      <Field label="Drop number" name="number" inputMode="numeric" defaultValue={String(drop?.number ?? nextNumber ?? 1)} />
      <Field label="Name, optional" name="title" defaultValue={drop?.title ?? ""} placeholder="e.g. Owambe edit" />
      <Field
        label="Goes live (Lagos time)"
        name="liveAt"
        type="datetime-local"
        defaultValue={drop?.liveAtInput ?? ""}
        hint="Shown on the home page as the next drop"
      />
      <div className="flex items-center gap-3 f-sm:col-span-3">
        <button className="btn-primary min-h-10 px-4 py-2" disabled={pending}>{drop ? "Save" : "Add drop"}</button>
        <Result state={state} />
      </div>
    </form>
  );
}

export function DropActions({ dropId, released, draftCount }: { dropId: string; released: boolean; draftCount: number }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<DropActionState>({});
  const run = (fn: () => Promise<DropActionState>) => start(async () => setResult(await fn()));
  return (
    <div className="flex flex-wrap items-center gap-3">
      {(!released || draftCount > 0) && (
        <button
          type="button"
          className="btn-pink min-h-10 px-4 py-2"
          disabled={pending}
          onClick={() => {
            if (confirm(released ? `Put the ${draftCount} remaining draft pieces on sale now?` : "Release this drop? Its pieces go on sale straight away.")) {
              run(() => releaseDrop(dropId));
            }
          }}
        >
          {released ? "Release remaining pieces" : "Release drop now"}
        </button>
      )}
      {released ? (
        <button type="button" className="text-sm underline underline-offset-4" disabled={pending} onClick={() => run(() => unreleaseDrop(dropId))}>
          Mark as coming soon again
        </button>
      ) : (
        <button
          type="button"
          className="text-sm text-danger underline underline-offset-4"
          disabled={pending}
          onClick={() => confirm("Delete this drop? Its pieces stay in Products, just not in a drop.") && run(() => deleteDrop(dropId))}
        >
          Delete drop
        </button>
      )}
      <Result state={result} />
    </div>
  );
}
