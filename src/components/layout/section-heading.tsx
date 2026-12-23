import Link from "next/link";

/** Section title on the left with an optional "view all" link on the right. */
export function SectionHeading({
  id,
  title,
  action,
}: {
  id: string;
  title: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="flex items-end justify-between gap-6 border-b-2 border-ink pb-3">
      <h2 id={id} className="title-section">
        {title}
      </h2>
      {action && (
        <Link href={action.href} className="link-arrow shrink-0">
          {action.label}
        </Link>
      )}
    </div>
  );
}
