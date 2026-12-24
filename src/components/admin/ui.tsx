import { Children, cloneElement, isValidElement, useId, type ReactElement } from "react";
import { PasswordInput } from "@/components/ui/password-input";

// Small shared pieces for admin screens: dense and readable, in the same
// shapes and type as the shop (rounded panels, pill badges, Bodoni titles).

export function PageHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <h1 className="title-page">{title}</h1>
      {children && <div className="flex flex-wrap gap-3">{children}</div>}
    </div>
  );
}

export function Card({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-none border border-rule bg-white p-5 sm:p-6 ${className}`}>
      {title && <h2 className="label mb-4 text-ink-soft">{title}</h2>}
      {children}
    </section>
  );
}

/**
 * On phones each row becomes a card: the first cell is its title and every
 * other cell is a line with its column name beside it (taken from `head`), so
 * nothing is squeezed or cut off. From tablet width up it is a normal table.
 */
export function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  const rows = Children.map(children, (row) => {
    if (!isValidElement<{ children?: React.ReactNode }>(row)) return row;
    const cells = Children.map(row.props.children, (cell, i) =>
      isValidElement(cell) && cell.type === Td ? cloneElement(cell as ReactElement<{ label?: string }>, { label: head[i] }) : cell,
    );
    return cloneElement(row, {}, cells);
  });
  return (
    <div className="overflow-x-auto rounded-none border border-rule bg-white">
      <table className="w-full text-left text-sm max-md:block">
        <thead className="bg-wash/60 max-md:hidden">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="label whitespace-nowrap px-4 py-3.5 text-[11px] text-ink-soft">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-rule max-md:block max-md:[&>tr]:block max-md:[&>tr]:px-4 max-md:[&>tr]:py-3">{rows}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, className = "", label, colSpan }: { children: React.ReactNode; className?: string; label?: string; colSpan?: number }) {
  return (
    <td
      data-label={label}
      colSpan={colSpan}
      className={`px-4 py-3 align-top max-md:grid max-md:grid-cols-[6.5rem_minmax(0,1fr)] max-md:items-baseline max-md:justify-items-start max-md:gap-3 max-md:px-0 max-md:py-1 max-md:before:text-xs max-md:before:text-muted max-md:before:content-[attr(data-label)] max-md:first:block max-md:first:pb-2 max-md:first:text-base max-md:first:before:hidden ${className}`}
    >
      {children}
    </td>
  );
}

const badge: Record<string, string> = {
  PENDING_PAYMENT: "bg-rule/60",
  PAID: "bg-pink",
  PROCESSING: "bg-wash border border-rule",
  DISPATCHED: "bg-[#dfe6ef]",
  DELIVERED: "bg-[#dcebdc]",
  CANCELLED: "bg-rule/40 text-muted",
  ACTIVE: "bg-[#dcebdc]",
  DRAFT: "bg-rule/60",
  ARCHIVED: "bg-rule/40 text-muted",
};

export function Badge({ value, label }: { value: string; label?: string }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-3 py-0.5 text-xs font-semibold ${badge[value] ?? "bg-rule/60"}`}>{label ?? value}</span>;
}

export function Field({
  label,
  name,
  error,
  hint,
  className = "",
  ...props
}: { label: string; name: string; error?: string; hint?: string; className?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const noteId = `${id}-note`;
  const note = error ?? hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="label mb-2 block text-ink-soft">{label}</label>
      {props.type === "password" ? (
        <PasswordInput id={id} name={name} className="input py-2.5 text-sm" aria-invalid={!!error} aria-describedby={note ? noteId : undefined} {...props} />
      ) : (
        <input id={id} name={name} className="input py-2.5 text-sm" aria-invalid={!!error} aria-describedby={note ? noteId : undefined} {...props} />
      )}
      {note && <p id={noteId} className={`mt-1 text-xs ${error ? "text-danger" : "text-muted"}`}>{note}</p>}
    </div>
  );
}
