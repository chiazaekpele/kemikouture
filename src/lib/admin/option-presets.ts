// Quick picks for the product editor's Sizes and Colours. The owner can add
// any other size or colour too; these just save typing for the common ones.

export const SIZE_PRESETS = ["XS", "S", "M", "L", "XL", "XXL", "3XL"] as const;

export const COLOUR_PRESETS = [
  { name: "Black", hex: "#111111" },
  { name: "White", hex: "#ffffff" },
  { name: "Cream", hex: "#f3ead8" },
  { name: "Beige", hex: "#d9c3a5" },
  { name: "Brown", hex: "#6b4a35" },
  { name: "Baby pink", hex: "#f4c2c9" },
  { name: "Pink", hex: "#e88aa4" },
  { name: "Red", hex: "#c0392b" },
  { name: "Orange", hex: "#e67e22" },
  { name: "Yellow", hex: "#f1c40f" },
  { name: "Green", hex: "#2e7d4f" },
  { name: "Blue", hex: "#2f5fa7" },
  { name: "Navy", hex: "#1f2a44" },
  { name: "Grey", hex: "#8e8e93" },
  { name: "Purple", hex: "#7d4f9e" },
] as const;

export type Choice = { value: string; swatchHex: string | null };

const SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "2XL", "XXXL", "3XL", "4XL", "5XL", "ONE SIZE"];

/** Standard size order (XS before S before M…), then numbers in numeric order (8, 10, 12). */
export function compareSizes(a: string, b: string) {
  const ia = SIZE_ORDER.indexOf(a.trim().toUpperCase());
  const ib = SIZE_ORDER.indexOf(b.trim().toUpperCase());
  if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  return a.localeCompare(b, undefined, { numeric: true });
}

/** A picked choice travels in the form as "Name" or "Name|#hex". */
export const encodeChoice = (value: string, hex?: string | null) => (hex ? `${value}|${hex}` : value);

export function decodeChoice(raw: string): Choice | null {
  const [value, hex] = raw.split("|");
  const v = value?.trim().slice(0, 40);
  if (!v) return null;
  return { value: v, swatchHex: hex && /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.toLowerCase() : null };
}

/**
 * Reads the size or colour choices a form sent under `prefix`: ticked quick
 * picks (`${prefix}.pick`, repeatable) plus typed extras (`${prefix}.extra`,
 * comma-separated). Duplicates are dropped, ignoring case.
 */
export function readChoices(formData: FormData, prefix: "size" | "colour"): Choice[] {
  const raw = [
    ...formData.getAll(`${prefix}.pick`).map(String),
    ...String(formData.get(`${prefix}.extra`) ?? "").split(","),
  ];
  const seen = new Set<string>();
  const out: Choice[] = [];
  for (const r of raw) {
    const c = decodeChoice(r);
    if (!c || seen.has(c.value.toLowerCase())) continue;
    seen.add(c.value.toLowerCase());
    out.push(c);
  }
  return out.slice(0, 30);
}
