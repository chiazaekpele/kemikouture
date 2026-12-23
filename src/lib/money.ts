const naira = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0,
});

/** Format an integer kobo amount as Naira, e.g. 2500000 → "₦25,000". */
export function formatNaira(kobo: number) {
  return naira.format(Math.round(kobo / 100));
}
