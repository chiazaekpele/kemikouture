import { formatNaira } from "@/lib/money";

export function Price({
  amount,
  compareAt,
  from = false,
  className = "",
}: {
  amount: number;
  compareAt?: number | null;
  from?: boolean;
  className?: string;
}) {
  const onSale = compareAt != null && compareAt > amount;
  return (
    <span className={`figures ${className}`}>
      {from && <span className="text-muted">From </span>}
      <span className={onSale ? "text-pink-ink" : undefined}>{formatNaira(amount)}</span>
      {onSale && (
        <>
          {" "}
          <s className="text-muted">
            <span className="sr-only">Was </span>
            {formatNaira(compareAt)}
          </s>
        </>
      )}
    </span>
  );
}
