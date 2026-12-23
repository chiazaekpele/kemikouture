import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ImageManager, OptionsEditor, ProductDetailsForm, PublishPanel, VariantTable, type StockGrid } from "@/components/admin/product-editor";
import { Badge } from "@/components/admin/ui";
import { requireOwner } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { dropChoices } from "@/lib/admin/drops";

export const metadata = { title: "Edit product" };

export default function EditProductPage(props: PageProps<"/admin/products/[id]">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <Editor params={props.params} />
    </Suspense>
  );
}

async function Editor({ params }: Pick<PageProps<"/admin/products/[id]">, "params">) {
  await requireOwner();
  const { id } = await params;
  const [product, categories, drops] = await Promise.all([
    db.product.findUnique({
      where: { id },
      include: {
        categories: true,
        options: { orderBy: { sortOrder: "asc" }, include: { values: { orderBy: { sortOrder: "asc" } } } },
        // Lines removed with the old "Stop selling this size" are included and shown as hidden, so they can be switched back on.
        variants: {
          orderBy: { createdAt: "asc" },
          include: { optionValues: { include: { optionValue: { include: { option: true } } } } },
        },
        images: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
      },
    }),
    db.category.findMany({ where: { archivedAt: null }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    dropChoices(),
  ]);
  if (!product) notFound();

  const variants = product.variants
    .filter((v) => !v.archivedAt || v.optionValues.length === product.options.length)
    .map((v) => ({
    id: v.id,
    label: [...v.optionValues].sort((a, b) => a.optionValue.option.sortOrder - b.optionValue.option.sortOrder).map((o) => o.optionValue.value).join(" / "),
    sku: v.sku,
    price: v.price,
    compareAtPrice: v.compareAtPrice,
    stockOnHand: v.stockOnHand,
    stockReserved: v.stockReserved,
    lowStockThreshold: v.lowStockThreshold,
    isActive: v.isActive && !v.archivedAt,
    valueIds: v.optionValues.map((o) => o.optionValueId),
  }));
  // Exactly a size and a colour choice: quantities as a grid, colours down and sizes across.
  const sizeOpt = product.options.find((o) => /^sizes?$/i.test(o.name.trim()));
  const colourOpt = product.options.find((o) => /^colou?rs?$/i.test(o.name.trim()));
  const grid: StockGrid | undefined =
    product.options.length === 2 && sizeOpt && colourOpt
      ? { sizes: sizeOpt.values.map((v) => ({ id: v.id, value: v.value })), colours: colourOpt.values.map((v) => ({ id: v.id, value: v.value, swatchHex: v.swatchHex })) }
      : undefined;
  const available = variants.filter((v) => v.isActive).reduce((n, v) => n + Math.max(0, v.stockOnHand - v.stockReserved), 0);
  // Photos can be linked to a colour (or a style), so the shop shows the right ones when a customer picks it.
  const colourValues = product.options
    .filter((o) => /colou?r|style/i.test(o.name))
    .flatMap((o) => o.values.map((v) => ({ id: v.id, value: /colou?r/i.test(o.name) ? v.value : `${o.name}: ${v.value}`, swatchHex: v.swatchHex })));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link href="/admin/products" className="text-sm text-muted hover:text-body">← Products</Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="title-page">{product.name}</h1>
          <Badge value={product.status} />
          {product.status === "ACTIVE" && <Link href={`/products/${product.slug}`} className="text-sm underline" target="_blank">View in shop ↗</Link>}
        </div>
      </div>

      <PublishPanel
        productId={product.id}
        status={product.status}
        photos={product.images.length}
        available={available}
        hiddenSizes={variants.filter((v) => !v.isActive).length}
        totalSizes={variants.length}
        hasChoices={product.options.length > 0}
      />

      <Step n={1} title="Photos" done={product.images.length > 0} hint="Photos from your phone are fine. The first photo is the one shoppers see in the shop.">
        <ImageManager
          productId={product.id}
          productName={product.name}
          images={product.images.map((i) => ({ id: i.id, publicId: i.cloudinaryPublicId, alt: i.alt, optionValueId: i.optionValueId }))}
          colourValues={colourValues}
        />
      </Step>

      <Step n={2} title="Sizes & colours" done={product.options.length > 0} hint="One size and one colour? Nothing to do here.">
        <OptionsEditor
          productId={product.id}
          options={product.options.map((o) => ({ id: o.id, name: o.name, values: o.values.map((v) => ({ id: v.id, value: v.value, swatchHex: v.swatchHex })) }))}
        />
      </Step>

      <Step n={3} title="How many you have" done={available > 0}>
        <VariantTable productId={product.id} variants={variants} hasOptions={product.options.length > 0} grid={grid} />
      </Step>

      <Step n={4} title="Name, price & description" done>
        <ProductDetailsForm
          product={{
            id: product.id,
            name: product.name,
            slug: product.slug,
            description: product.description,
            fabric: product.fabric,
            care: product.care,
            basePrice: product.basePrice,
            compareAtPrice: product.compareAtPrice,
            seoTitle: product.seoTitle,
            seoDescription: product.seoDescription,
            isFeatured: product.isFeatured,
            isOneOff: product.isOneOff,
            categoryIds: product.categories.map((c) => c.categoryId),
            dropId: product.dropId,
          }}
          categories={categories}
          drops={drops}
        />
      </Step>
    </div>
  );
}

function Step({ n, title, hint, done, children }: { n: number; title: string; hint?: string; done: boolean; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`step-${n}`} className="rounded-none border border-rule bg-white p-5 f-sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <span
          aria-hidden
          className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold ${done ? "bg-ink text-on-ink" : "border border-rule text-ink"}`}
        >
          {done ? <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"><path d="M3.5 8.5l3 3 6-7" /></svg> : n}
        </span>
        <div>
          <h2 id={`step-${n}`} className="title-card">
            {title}
            {done && <span className="sr-only"> (done)</span>}
          </h2>
          {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}
