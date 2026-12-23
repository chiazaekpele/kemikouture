// DEVELOPMENT FIXTURES ONLY (TRD §5.5, PRD §10).
// They read like real stock (no "sample" labels) so the layout can be judged;
// every record is tracked in prisma/sample-data.ts and removed by `npm run db:unseed`.
// Category names follow the product types on Kemikouture's discovery form
// (dresses, tops, skirts). Pieces sit in two sample drops: one released, one coming.
import { config } from "dotenv";
config({ path: ".env.local" });

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to seed sample data in production.");
  process.exit(1);
}

const { db } = await import("../src/lib/db");
const { recordSampleData, removeSampleData } = await import("./sample-data");

await removeSampleData(db);

const categories = [
  { name: "Dresses", slug: "dresses" },
  { name: "Tops", slug: "tops" },
  { name: "Skirts", slug: "skirts" },
];

const dropIds = {
  1: (await db.drop.create({ data: { number: 1, liveAt: new Date(Date.now() - 2 * 86_400_000), releasedAt: new Date(Date.now() - 2 * 86_400_000) } })).id,
  2: (await db.drop.create({ data: { number: 2, liveAt: new Date(Date.now() + 5 * 86_400_000 + 3_600_000 * 3) } })).id,
};
const dropCodes = { 1: 0, 2: 0 };

const catIds: Record<string, string> = {};
const productIds: string[] = [];
for (const [i, c] of categories.entries()) {
  const row = await db.category.create({
    data: { ...c, sortOrder: i },
  });
  catIds[c.slug] = row.id;
}

const COLOURS = {
  Plum: "#5b1f3c",
  Pink: "#f28bbf",
  White: "#f7f7f5",
  Black: "#1a1a1a",
} as const;

type Spec = {
  label: string;
  category: string;
  price: number; // Naira
  sizes?: string[];
  colours?: (keyof typeof COLOURS)[];
  styles?: string[];
  stock: (i: number) => number; // stock per variant index
  drop?: 1 | 2;
  star?: boolean;
  oneOff?: boolean; // thrift piece: only one
  photos?: Partial<Record<keyof typeof COLOURS, string>>; // her own photos in /public/placeholders
};

const specs: Spec[] = [
  // Drop 1: thrift one-offs (one size, one piece) and restocked new items.
  { label: "Button cardigan", category: "tops", price: 2200, sizes: ["S", "M", "L"], colours: ["Plum", "Black"], stock: () => 3, drop: 1, star: true, photos: { Plum: "/placeholders/plum-button-cardigan.webp" } },
  { label: "Floral midi dress", oneOff: true, category: "dresses", price: 4500, sizes: ["M"], stock: () => 1, drop: 1 },
  { label: "Polka dot tea dress", oneOff: true, category: "dresses", price: 5000, sizes: ["L"], stock: () => 0, drop: 1 },
  { label: "Ribbed crop top", category: "tops", price: 3000, sizes: ["S", "M", "L"], colours: ["Pink", "White"], stock: (i) => (i % 2 ? 4 : 1), drop: 1 },
  { label: "Pleated mini skirt", category: "skirts", price: 3500, sizes: ["S", "M"], colours: ["Black"], stock: () => 2, drop: 1 },
  { label: "Lace cami top", oneOff: true, category: "tops", price: 1800, sizes: ["S"], stock: () => 1, drop: 1 },
  { label: "Satin slip dress", category: "dresses", price: 6500, sizes: ["S", "M", "L", "XL"], colours: ["Pink"], stock: () => 5, drop: 1 },
  { label: "Denim midi skirt", oneOff: true, category: "skirts", price: 2500, sizes: ["M"], stock: () => 1, drop: 1 },
  // Drop 2 is announced but not released, so its pieces stay drafts.
  { label: "Wrap dress", category: "dresses", price: 7000, sizes: ["M", "L"], colours: ["White"], stock: () => 3, drop: 2 },
];

function cartesian<T>(lists: T[][]): T[][] {
  return lists.reduce<T[][]>((acc, list) => acc.flatMap((a) => list.map((x) => [...a, x])), [[]]);
}

for (const [n, spec] of specs.entries()) {
  const name = spec.label;
  const slug = spec.label.toLowerCase().replace(/\s+/g, "-");
  const product = await db.product.create({
    data: {
      name,
      slug,
      description: "",
      status: spec.drop === 2 ? "DRAFT" : "ACTIVE",
      isFeatured: Boolean(spec.star),
      isOneOff: Boolean(spec.oneOff),
      ...(spec.drop ? { dropId: dropIds[spec.drop], dropCode: ++dropCodes[spec.drop] } : {}),
      basePrice: spec.price * 100,
      publishedAt: new Date(Date.now() - n * 86_400_000),
      categories: { create: { categoryId: catIds[spec.category] } },
    },
  });
  productIds.push(product.id);

  const optionDefs: { name: string; values: { value: string; swatchHex?: string }[] }[] = [];
  if (spec.sizes) optionDefs.push({ name: "Size", values: spec.sizes.map((value) => ({ value })) });
  if (spec.colours) optionDefs.push({ name: "Colour", values: spec.colours.map((c) => ({ value: c, swatchHex: COLOURS[c] })) });
  if (spec.styles) optionDefs.push({ name: "Style", values: spec.styles.map((value) => ({ value })) });

  const valueIdLists: string[][] = [];
  for (const [i, def] of optionDefs.entries()) {
    const option = await db.productOption.create({
      data: {
        productId: product.id,
        name: def.name,
        sortOrder: i,
        values: { create: def.values.map((v, j) => ({ ...v, sortOrder: j })) },
      },
      include: { values: { orderBy: { sortOrder: "asc" } } },
    });
    valueIdLists.push(option.values.map((v) => v.id));
    if (def.name === "Colour") {
      for (const [j, v] of option.values.entries()) {
        await db.productImage.create({
          data: { productId: product.id, cloudinaryPublicId: spec.photos?.[v.value as keyof typeof COLOURS] ?? `sample:${slug}-${v.value}`, alt: `${name} in ${v.value}`, sortOrder: j, optionValueId: v.id },
        });
      }
    }
  }
  if (!spec.colours) {
    await db.productImage.create({
      data: { productId: product.id, cloudinaryPublicId: `sample:${slug}`, alt: name, sortOrder: 0 },
    });
  }

  for (const [i, combo] of cartesian(valueIdLists).entries()) {
    const stock = spec.stock(i);
    await db.variant.create({
      data: {
        productId: product.id,
        sku: `SAMPLE-${n + 1}-${i + 1}`,
        price: spec.price * 100,
        stockOnHand: stock,
        lowStockThreshold: spec.oneOff ? 0 : 2,
        optionValues: { create: combo.map((optionValueId) => ({ optionValueId })) },
      },
    });
  }
}

// Sample delivery zones. Real locations, rates and timelines are PRD O-5.
const { NIGERIAN_STATES } = await import("../src/lib/nigeria");
const zones = await db.deliveryZone.createManyAndReturn({
  data: [
    { name: "Lagos delivery", states: ["Lagos"], fee: 3_000_00, etaText: "1–3 working days", sortOrder: 0 },
    { name: "Other states", states: NIGERIAN_STATES.filter((s) => s !== "Lagos"), fee: 6_500_00, etaText: "3–7 working days", sortOrder: 1 },
  ],
});

await recordSampleData(db, {
  products: productIds,
  categories: Object.values(catIds),
  drops: Object.values(dropIds),
  zones: zones.map((z) => z.id),
});

console.log(`Seeded ${specs.length} sample products and ${categories.length} categories.`);
await db.$disconnect();
