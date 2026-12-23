/**
 * Inner-page title, set like a magazine section opener: big Bodoni title with an
 * optional italic accent, an intro, and a heavy rule beneath.
 */
export function PageHeader({
  title,
  accent,
  intro,
  breadcrumb,
  aside,
  center = false,
  className = "",
}: {
  title: React.ReactNode;
  accent?: string;
  intro?: React.ReactNode;
  breadcrumb?: React.ReactNode;
  aside?: React.ReactNode;
  center?: boolean;
  className?: string;
}) {
  return (
    <header className={`border-b-2 border-ink pb-6 sm:pb-8 ${center ? "text-center" : ""} ${className}`}>
      {breadcrumb && (
        <nav aria-label="Breadcrumb" className="mb-5 text-sm text-muted">
          {breadcrumb}
        </nav>
      )}
      <div className={`flex flex-wrap items-end gap-x-10 gap-y-6 ${center ? "justify-center" : "justify-between"}`}>
        <div className={center ? "mx-auto" : ""}>
          <h1 className="title-page">
            {title}
            {accent && <em className="font-bold"> {accent}</em>}
          </h1>
          {intro && <div className={`mt-4 max-w-2xl text-lg leading-relaxed text-muted ${center ? "mx-auto" : ""}`}>{intro}</div>}
        </div>
        {aside}
      </div>
    </header>
  );
}
