import { availabilityLabel, type Availability } from "@/lib/catalogue/availability";

const styles: Record<Availability, string> = {
  in_stock: "text-success",
  low_stock: "text-pink-ink",
  sold_out: "text-muted",
};

export function AvailabilityBadge({ value }: { value: Availability }) {
  return <span className={`text-xs font-semibold ${styles[value]}`}>{availabilityLabel[value]}</span>;
}
